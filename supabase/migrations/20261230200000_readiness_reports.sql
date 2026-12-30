-- Automatic Funding Readiness Reports.
-- A loan application from GHL lands in loan_applications and queues a readiness_reports row.
-- Claude builds the report on a schedule, the team approves it in the Team Desk, then it goes to the client
-- and a summary goes to the referring partner (unless the partner turned summaries off).

alter table public.partners add column if not exists report_summaries_off boolean not null default false;

create table if not exists public.loan_applications (
  id bigint generated always as identity primary key,
  deal_id bigint references public.deals(id) on delete set null,
  email text not null,
  first text, last text, phone text, company text,
  credit_method text check (credit_method in ('upload', 'mfsn')),
  credit_report_urls text[] not null default '{}',
  answers jsonb not null default '{}',      -- every form answer, with passwords removed
  ghl_contact_id text,
  received_at timestamptz not null default now()
);
create index if not exists loan_applications_deal on public.loan_applications(deal_id);
alter table public.loan_applications enable row level security;
drop policy if exists "team reads applications" on public.loan_applications;
create policy "team reads applications" on public.loan_applications for select using (public.is_team());

create table if not exists public.readiness_reports (
  id bigint generated always as identity primary key,
  deal_id bigint references public.deals(id) on delete cascade,
  application_id bigint references public.loan_applications(id) on delete set null,
  status text not null default 'queued'
    check (status in ('needs_report', 'queued', 'building', 'ready', 'changes', 'approved', 'sent', 'failed', 'skipped')),
  credit_report_paths text[] not null default '{}',   -- files the team uploaded to the readiness bucket
  score int, max_score int, verdict text,
  team_summary text,          -- what the reviewer reads first
  affiliate_summary text,     -- score, verdict and next step only, never credit details
  client_email_subject text, client_email_body text,
  pdf_path text,              -- readiness bucket path of the client PDF
  plan_url text,              -- internal funding plan and sequence (Claude Doc)
  review_note text, reviewed_by text, reviewed_at timestamptz,
  sent_at timestamptz, affiliate_sent_at timestamptz,
  attempts int not null default 0, error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists readiness_reports_status on public.readiness_reports(status);
create index if not exists readiness_reports_deal on public.readiness_reports(deal_id);
alter table public.readiness_reports enable row level security;
drop policy if exists "team reads reports" on public.readiness_reports;
create policy "team reads reports" on public.readiness_reports for select using (public.is_team());

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists readiness_reports_touch on public.readiness_reports;
create trigger readiness_reports_touch before update on public.readiness_reports for each row execute function public.touch_updated_at();

-- Private file bucket: credit reports the team uploads and the finished client PDFs.
insert into storage.buckets (id, name, public) values ('readiness', 'readiness', false) on conflict (id) do nothing;
drop policy if exists "readiness: team reads" on storage.objects;
create policy "readiness: team reads" on storage.objects for select using (bucket_id = 'readiness' and public.is_team());
drop policy if exists "readiness: team uploads" on storage.objects;
create policy "readiness: team uploads" on storage.objects for insert with check (bucket_id = 'readiness' and public.is_team());

-- Team approves a report or sends it back with a note.
create or replace function public.team_review_report(p_id bigint, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path to 'public' as $$
declare r readiness_reports; who text;
begin
  if not public.is_team() then raise exception 'not_allowed'; end if;
  select * into r from readiness_reports where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  select email into who from partners where id = auth.uid();
  if p_action = 'approve' then
    if r.status <> 'ready' then raise exception 'not_ready'; end if;
    update readiness_reports set status = 'approved', reviewed_by = who, reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), '') where id = p_id;
  elsif p_action = 'changes' then
    if r.status not in ('ready', 'approved') then raise exception 'not_ready'; end if;
    if coalesce(trim(p_note), '') = '' then raise exception 'note_needed'; end if;
    update readiness_reports set status = 'changes', reviewed_by = who, reviewed_at = now(), review_note = left(trim(p_note), 2000) where id = p_id;
  elsif p_action = 'skip' then
    update readiness_reports set status = 'skipped', reviewed_by = who, reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), '') where id = p_id;
  else raise exception 'bad_action';
  end if;
  return 'ok';
end $$;
revoke all on function public.team_review_report(bigint, text, text) from public, anon;
grant execute on function public.team_review_report(bigint, text, text) to authenticated;

-- Team uploaded a credit report (for example one pulled from MyFreeScoreNow): queue the report to be built.
create or replace function public.team_report_file(p_id bigint, p_path text) returns text
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_team() then raise exception 'not_allowed'; end if;
  if p_path !~ '^[0-9]+/' then raise exception 'bad_path'; end if;
  update readiness_reports set credit_report_paths = array_append(credit_report_paths, p_path),
    status = case when status in ('needs_report', 'failed') then 'queued' else status end, error = null
  where id = p_id;
  return 'ok';
end $$;
revoke all on function public.team_report_file(bigint, text) from public, anon;
grant execute on function public.team_report_file(bigint, text) to authenticated;

-- Shared secret for the GHL intake webhook and Claude's scheduled runs.
insert into public.app_config (key, value) values ('reports_token', encode(extensions.gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
