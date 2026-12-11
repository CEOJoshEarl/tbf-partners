-- Credit repair fulfillment, inside the partner portal.
-- Partners see only their own credit clients; the team sees all.
-- Credit repair is partner-only: the team talks to the partner, never the end client.

-- 1. Fulfillment partners: 50/50 on funding, and access to Credit Clients.
alter table public.partners add column if not exists fulfillment boolean not null default false;

create or replace function public.is_fulfillment() returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce((select fulfillment and removed_at is null from partners where id = auth.uid()), false) $$;

-- Partners can't switch themselves to fulfillment.
create or replace function public.guard_partner() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_team() and auth.uid() is not null then
    new.code := old.code; new.role := old.role; new.referred_by := old.referred_by; new.email := old.email; new.high_volume := old.high_volume; new.removed_at := old.removed_at;
    new.fulfillment := old.fulfillment;
  end if;
  return new;
end $$;

-- Fulfillment partners always earn 50% of the fee. Everyone else keeps the 30% / high-volume rule.
create or replace function public.team_set_round_payment(p_deal bigint, p_round integer, p_amount numeric)
returns void language plpgsql security definer set search_path = public
as $$
declare fee numeric; d deals%rowtype; hv boolean; ff boolean; sponsor text; n int;
begin
  if not public.is_team() then raise exception 'not allowed'; end if;
  if p_amount is not null and (p_amount < 0 or p_amount > 10000000) then raise exception 'bad amount'; end if;
  if p_amount is null then delete from round_payments where deal_id = p_deal and round = p_round;
  else insert into round_payments (deal_id, round, amount) values (p_deal, p_round, p_amount) on conflict (deal_id, round) do update set amount = excluded.amount, paid_at = now(); end if;
  select coalesce(sum(amount), 0) into fee from round_payments where deal_id = p_deal;
  select * into d from deals where id = p_deal;
  select high_volume, fulfillment, referred_by into hv, ff, sponsor from partners where code = d.partner_code;
  update deals set collected_fee = fee,
    commission = case when partner_code is null then 0
      else round(fee * (case when coalesce(ff, false) then 50 when coalesce(hv, false) then coalesce(d.hv_payout_pct, 50) else coalesce(d.payout_pct, 30) end) / 100, 2) end,
    override_amt = case when sponsor is null then 0 else round(fee * coalesce(d.override_pct, 2.5) / 100, 2) end where id = p_deal;
  if p_amount is not null and coalesce(d.email, '') <> '' then
    insert into feedback_sent (deal_id, kind, round) values (p_deal, 'round_survey', p_round) on conflict do nothing;
    get diagnostics n = row_count;
    if n = 1 then
      perform notify_ghl(jsonb_build_object('kind', 'round_survey', 'round', p_round, 'email', d.email, 'first', d.first, 'last', d.last, 'phone', coalesce(d.phone, ''), 'company', coalesce(d.company, '')));
    end if;
  end if;
end $$;

-- 2. Credit repair tables.
create table if not exists public.credit_clients (
  id bigserial primary key,
  partner_code text not null,
  first text not null default '', last text not null default '',
  email text not null default '', phone text not null default '',
  stage int not null default 1 check (stage between 1 and 8),
  eq_start int, ex_start int, tu_start int,
  eq_now int, ex_now int, tu_now int,
  note text not null default '',
  deal_id bigint references public.deals(id) on delete set null,
  graduated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists credit_clients_partner on public.credit_clients (partner_code);

create table if not exists public.credit_items (
  id bigserial primary key,
  client_id bigint not null references public.credit_clients(id) on delete cascade,
  creditor text not null default '', acct text not null default '',
  kind text not null default 'Collection', amount numeric,
  eq text not null default 'na' check (eq in ('na','pending','dispute','deleted','updated','verified')),
  ex text not null default 'na' check (ex in ('na','pending','dispute','deleted','updated','verified')),
  tu text not null default 'na' check (tu in ('na','pending','dispute','deleted','updated','verified')),
  round int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists credit_items_client on public.credit_items (client_id);

create table if not exists public.credit_rounds (
  id bigserial primary key,
  client_id bigint not null references public.credit_clients(id) on delete cascade,
  n int not null, mailed_at date not null default current_date, letters int not null default 0,
  unique (client_id, n)
);

create table if not exists public.credit_docs (
  id bigserial primary key,
  client_id bigint not null references public.credit_clients(id) on delete cascade,
  kind text not null default 'other', name text not null default '', path text,
  status text not null default 'missing' check (status in ('missing','review','verified','rejected')),
  uploaded_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists credit_docs_client on public.credit_docs (client_id);

create table if not exists public.credit_messages (
  id bigserial primary key,
  client_id bigint not null references public.credit_clients(id) on delete cascade,
  sender text not null check (sender in ('partner','team')),
  sender_name text not null default '',
  body text not null,
  internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists credit_messages_client on public.credit_messages (client_id);

drop trigger if exists credit_clients_touch on public.credit_clients;
create trigger credit_clients_touch before update on public.credit_clients for each row execute function public.touch_updated_at();

-- 3. Who can see what.
create or replace function public.owns_credit_client(p_client bigint) returns boolean
language sql stable security definer set search_path = public
as $$ select public.is_team() or exists (select 1 from credit_clients c where c.id = p_client and c.partner_code = public.my_code()) $$;

alter table public.credit_clients enable row level security;
alter table public.credit_items enable row level security;
alter table public.credit_rounds enable row level security;
alter table public.credit_docs enable row level security;
alter table public.credit_messages enable row level security;

create policy "credit clients: own or team" on public.credit_clients for select to authenticated using (partner_code = public.my_code() or public.is_team());
create policy "credit clients: team edits" on public.credit_clients for update to authenticated using (public.is_team()) with check (public.is_team());
create policy "credit clients: team deletes" on public.credit_clients for delete to authenticated using (public.is_team());
create policy "credit clients: team adds" on public.credit_clients for insert to authenticated with check (public.is_team());

create policy "credit items: own or team" on public.credit_items for select to authenticated using (public.owns_credit_client(client_id));
create policy "credit items: team writes" on public.credit_items for all to authenticated using (public.is_team()) with check (public.is_team());

create policy "credit rounds: own or team" on public.credit_rounds for select to authenticated using (public.owns_credit_client(client_id));
create policy "credit rounds: team writes" on public.credit_rounds for all to authenticated using (public.is_team()) with check (public.is_team());

create policy "credit docs: own or team" on public.credit_docs for select to authenticated using (public.owns_credit_client(client_id));
create policy "credit docs: owner uploads" on public.credit_docs for insert to authenticated with check (public.owns_credit_client(client_id));
create policy "credit docs: team reviews" on public.credit_docs for update to authenticated using (public.is_team()) with check (public.is_team());
create policy "credit docs: team deletes" on public.credit_docs for delete to authenticated using (public.is_team());

create policy "credit messages: own or team" on public.credit_messages for select to authenticated using (public.is_team() or (not internal and public.owns_credit_client(client_id)));

-- 4. Actions.
-- A fulfillment partner submits a client. Starts the standard document checklist.
create or replace function public.partner_add_credit_client(p_first text, p_last text, p_email text, p_phone text, p_note text default '')
returns bigint language plpgsql security definer set search_path = public
as $$
declare cid bigint; code text := public.my_code();
begin
  if code is null or not (public.is_fulfillment() or public.is_team()) then raise exception 'not allowed'; end if;
  if length(trim(coalesce(p_first, ''))) = 0 or length(trim(coalesce(p_last, ''))) = 0 then raise exception 'name required'; end if;
  insert into credit_clients (partner_code, first, last, email, phone, note)
  values (code, left(trim(p_first), 80), left(trim(p_last), 80), lower(left(trim(coalesce(p_email, '')), 200)), left(trim(coalesce(p_phone, '')), 40), left(trim(coalesce(p_note, '')), 2000))
  returning id into cid;
  insert into credit_docs (client_id, kind, name, status) values
    (cid, 'id', 'Photo ID', 'missing'), (cid, 'address', 'Proof of address', 'missing'),
    (cid, 'ssn', 'Social Security card', 'missing'), (cid, 'agreement', 'Signed service agreement', 'missing');
  return cid;
end $$;

-- Partner and team message each other on a client file. Team can leave internal notes.
create or replace function public.credit_send_message(p_client bigint, p_text text, p_internal boolean default false)
returns void language plpgsql security definer set search_path = public
as $$
declare t text := trim(coalesce(p_text, '')); who text; team boolean := public.is_team();
begin
  if not public.owns_credit_client(p_client) then raise exception 'not allowed'; end if;
  if length(t) = 0 or length(t) > 2000 then raise exception 'bad message'; end if;
  select coalesce(nullif(trim(coalesce(first, '') || ' ' || coalesce(last, '')), ''), email) into who from partners where id = auth.uid();
  insert into credit_messages (client_id, sender, sender_name, body, internal)
  values (p_client, case when team then 'team' else 'partner' end, coalesce(who, ''), t, team and coalesce(p_internal, false));
end $$;

-- A partner's uploaded file for a checklist item goes to review.
create or replace function public.credit_doc_uploaded(p_client bigint, p_kind text, p_name text, p_path text)
returns void language plpgsql security definer set search_path = public
as $$
declare done int;
begin
  if not public.owns_credit_client(p_client) then raise exception 'not allowed'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_client::text then raise exception 'bad path'; end if;
  update credit_docs set path = p_path, status = 'review', uploaded_by = case when public.is_team() then 'team' else 'partner' end, created_at = now()
    where client_id = p_client and kind = p_kind and kind <> 'other' and status in ('missing','rejected');
  get diagnostics done = row_count;
  if done = 0 then
    insert into credit_docs (client_id, kind, name, path, status, uploaded_by)
    values (p_client, coalesce(nullif(p_kind, ''), 'other'), left(coalesce(p_name, 'Document'), 120), p_path, 'review', case when public.is_team() then 'team' else 'partner' end);
  end if;
end $$;

-- A graduated (or nearly) credit client becomes a funding deal for the same partner.
create or replace function public.credit_send_to_funding(p_client bigint)
returns bigint language plpgsql security definer set search_path = public
as $$
declare c credit_clients%rowtype; did bigint; avg_now int;
begin
  if not public.owns_credit_client(p_client) then raise exception 'not allowed'; end if;
  select * into c from credit_clients where id = p_client for update;
  if c.deal_id is not null then return c.deal_id; end if;
  if c.stage < 7 then raise exception 'not ready'; end if;
  select round(avg(v))::int into avg_now from unnest(array[c.eq_now, c.ex_now, c.tu_now]) v where v is not null;
  insert into deals (partner_code, first, last, email, phone, company, score, product, source, notes)
  values (c.partner_code, c.first, c.last, c.email, c.phone, trim(c.first || ' ' || c.last), coalesce(avg_now::text, ''), 'Unsure, please advise', 'credit',
    jsonb_build_array(jsonb_build_object('at', now(), 'by', 'Credit repair',
      'text', 'Sent from credit repair. Scores now: Equifax ' || coalesce(c.eq_now::text, '–') || ', Experian ' || coalesce(c.ex_now::text, '–') || ', TransUnion ' || coalesce(c.tu_now::text, '–') || '.')))
  returning id into did;
  update credit_clients set deal_id = did where id = p_client;
  return did;
end $$;

revoke all on function public.partner_add_credit_client(text, text, text, text, text) from public, anon;
revoke all on function public.credit_send_message(bigint, text, boolean) from public, anon;
revoke all on function public.credit_doc_uploaded(bigint, text, text, text) from public, anon;
revoke all on function public.credit_send_to_funding(bigint) from public, anon;
grant execute on function public.partner_add_credit_client(text, text, text, text, text) to authenticated;
grant execute on function public.credit_send_message(bigint, text, boolean) to authenticated;
grant execute on function public.credit_doc_uploaded(bigint, text, text, text) to authenticated;
grant execute on function public.credit_send_to_funding(bigint) to authenticated;

-- 5. Private storage for credit documents: folder = client id.
insert into storage.buckets (id, name, public) values ('credit-docs', 'credit-docs', false) on conflict (id) do nothing;
create policy "credit docs: owner reads files" on storage.objects for select to authenticated
  using (bucket_id = 'credit-docs' and (case when split_part(name, '/', 1) ~ '^[0-9]{1,18}$' then public.owns_credit_client(split_part(name, '/', 1)::bigint) else false end));
create policy "credit docs: owner uploads files" on storage.objects for insert to authenticated
  with check (bucket_id = 'credit-docs' and (case when split_part(name, '/', 1) ~ '^[0-9]{1,18}$' then public.owns_credit_client(split_part(name, '/', 1)::bigint) else false end));

-- 6. Table permissions: logged-in users only; row rules above decide which rows.
revoke all on public.credit_clients, public.credit_items, public.credit_rounds, public.credit_docs, public.credit_messages from anon;
grant select, insert, update, delete on public.credit_clients, public.credit_items, public.credit_rounds, public.credit_docs to authenticated;
grant select on public.credit_messages to authenticated;
grant usage, select on sequence public.credit_clients_id_seq, public.credit_items_id_seq, public.credit_rounds_id_seq, public.credit_docs_id_seq, public.credit_messages_id_seq to authenticated;
revoke all on function public.is_fulfillment() from public, anon;
revoke all on function public.owns_credit_client(bigint) from public, anon;
grant execute on function public.is_fulfillment() to authenticated;
grant execute on function public.owns_credit_client(bigint) to authenticated;

-- 7. GHL alert: a credit client sent to funding reaches GHL like any new portal lead
--    (same webhook and fields the submit function sends for kind 'deal').
create or replace function public.notify_ghl_lead(p jsonb) returns void
language plpgsql security definer set search_path = public, extensions
as $$
declare u text;
begin
  select value into u from app_config where key = 'ghl_webhook';
  if u is null or u = '' then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object('source', 'partner-portal') || p, headers := '{"Content-Type":"application/json"}'::jsonb);
exception when others then
  raise warning 'notify_ghl_lead failed: %', sqlerrm;
end $$;
revoke all on function public.notify_ghl_lead(jsonb) from public, anon, authenticated;

create or replace function public.credit_send_to_funding(p_client bigint)
returns bigint language plpgsql security definer set search_path = public
as $$
declare c credit_clients%rowtype; did bigint; avg_now int; note text;
begin
  if not public.owns_credit_client(p_client) then raise exception 'not allowed'; end if;
  select * into c from credit_clients where id = p_client for update;
  if c.deal_id is not null then return c.deal_id; end if;
  if c.stage < 7 then raise exception 'not ready'; end if;
  select round(avg(v))::int into avg_now from unnest(array[c.eq_now, c.ex_now, c.tu_now]) v where v is not null;
  note := 'Sent from credit repair. Scores now: Equifax ' || coalesce(c.eq_now::text, '–') || ', Experian ' || coalesce(c.ex_now::text, '–') || ', TransUnion ' || coalesce(c.tu_now::text, '–') || '.';
  insert into deals (partner_code, first, last, email, phone, company, score, product, source, notes)
  values (c.partner_code, c.first, c.last, c.email, c.phone, trim(c.first || ' ' || c.last), coalesce(avg_now::text, ''), 'Unsure, please advise', 'credit',
    jsonb_build_array(jsonb_build_object('at', now(), 'by', 'Credit repair', 'text', note)))
  returning id into did;
  update credit_clients set deal_id = did where id = p_client;
  perform public.notify_ghl_lead(jsonb_build_object('kind', 'deal', 'ref', c.partner_code, 'first', c.first, 'last', c.last, 'email', c.email, 'phone', c.phone,
    'mobile', '', 'company', trim(c.first || ' ' || c.last), 'product', 'Unsure, please advise', 'sales', '', 'score', coalesce(avg_now::text, ''), 'tib', '', 'industry', '',
    'state', '', 'web', '', 'title', '', 'partnerId', '', 'refId', '', 'note', note, 'origin', 'credit-repair'));
  return did;
end $$;
revoke all on function public.credit_send_to_funding(bigint) from public, anon;
grant execute on function public.credit_send_to_funding(bigint) to authenticated;
