-- Partners can change their own login email from the Account page.
-- They must give their current password. The login, the partner record and the marketing history all move together.
create or replace function public.guard_partner() returns trigger
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_team() and auth.uid() is not null then
    new.code := old.code; new.role := old.role; new.referred_by := old.referred_by; new.high_volume := old.high_volume; new.removed_at := old.removed_at;
    new.fulfillment := old.fulfillment;
    -- Email only changes through partner_change_email, which checks the password first.
    if coalesce(current_setting('tbf.email_change', true), '') <> '1' then new.email := old.email; end if;
  end if;
  return new;
end $function$;

create table if not exists public.mkt_pipeline (email text primary key, opp_id text, stage_id text, updated_at timestamptz not null default now());
alter table public.mkt_pipeline enable row level security;
revoke all on public.mkt_pipeline from anon, authenticated;

-- Moves a partner to a new email everywhere at once. Internal: only the two functions below call it.
create or replace function public.move_partner_email(uid uuid, new_email text) returns text
language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare ne text := lower(trim(coalesce(new_email, ''))); old_email text; tok text;
begin
  if ne !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' or length(ne) > 200 then raise exception 'bad_email'; end if;
  select lower(email) into old_email from partners where id = uid;
  if not found then raise exception 'no_partner'; end if;
  if ne = old_email then return ne; end if;
  if exists (select 1 from auth.users where lower(email) = ne and id <> uid)
     or exists (select 1 from partners where lower(email) = ne and id <> uid) then raise exception 'email_taken'; end if;

  update auth.users set email = ne, updated_at = now() where id = uid;
  update auth.identities set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', ne), updated_at = now()
    where user_id = uid and provider = 'email';
  perform set_config('tbf.email_change', '1', true);
  update partners set email = ne where id = uid;
  perform set_config('tbf.email_change', '', true);

  -- Keep the same GHL contact and the record of what was already sent, so nothing is sent twice.
  if exists (select 1 from mkt_contacts where email = old_email) then delete from mkt_contacts where email = ne; end if;
  update mkt_contacts set email = ne where email = old_email;
  delete from mkt_pipeline where email = ne and exists (select 1 from mkt_pipeline where email = old_email);
  update mkt_pipeline set email = ne where email = old_email;
  update mkt_log set email = ne where lower(email) = old_email and audience = 'affiliate';

  -- Tell GHL to change the email on the same contact.
  begin
    select value into tok from app_config where key = 'mkt_cron_token';
    if coalesce(tok, '') <> '' then
      perform net.http_post(url := 'https://btufjscchoolcaevvzlx.supabase.co/functions/v1/affiliate-sync',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-tbf-token', tok),
        body := jsonb_build_object('action', 'email', 'email', ne));
    end if;
  exception when others then raise warning 'affiliate-sync failed: %', sqlerrm;
  end;
  return ne;
end $function$;
revoke all on function public.move_partner_email(uuid, text) from public, anon, authenticated;

-- A partner changes their own email. They must give their current password.
create or replace function public.partner_change_email(new_email text, current_password text) returns text
language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare uid uuid := auth.uid(); hash text;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select encrypted_password into hash from auth.users where id = uid;
  if hash is null or coalesce(current_password, '') = '' or crypt(current_password, hash) <> hash then
    perform pg_sleep(1); raise exception 'wrong_password';
  end if;
  if lower(trim(coalesce(new_email, ''))) = (select lower(email) from partners where id = uid) then raise exception 'same_email'; end if;
  return public.move_partner_email(uid, new_email);
end $function$;
revoke all on function public.partner_change_email(text, text) from public, anon;
grant execute on function public.partner_change_email(text, text) to authenticated;

-- The team corrects a partner's details, email included.
create or replace function public.team_update_partner(pid uuid, p_first text, p_last text, p_email text, p_phone text, p_company text) returns void
language plpgsql security definer set search_path to 'public', 'extensions' as $function$
begin
  if not public.is_team() then raise exception 'not_allowed'; end if;
  if trim(coalesce(p_first, '')) = '' then raise exception 'need_name'; end if;
  perform public.move_partner_email(pid, p_email);
  update partners set first = trim(p_first), last = trim(coalesce(p_last, '')), phone = trim(coalesce(p_phone, '')), company = trim(coalesce(p_company, '')) where id = pid;
end $function$;
revoke all on function public.team_update_partner(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.team_update_partner(uuid, text, text, text, text, text) to authenticated;
