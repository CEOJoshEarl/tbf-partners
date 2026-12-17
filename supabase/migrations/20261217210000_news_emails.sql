-- Partner news can also go out by email: client wins, partner wins, tools, trainings and updates.
-- The team ticks "email every partner"; the hourly marketing run sends it, one message per partner per day.
alter table public.news add column if not exists kind text not null default 'update';
alter table public.news add column if not exists subject text;
alter table public.news add column if not exists link text;
alter table public.news add column if not exists email_out boolean not null default false;
do $$ begin
  alter table public.news add constraint news_kind_check check (kind in ('update', 'client-win', 'partner-win', 'tool', 'training'));
exception when duplicate_object then null; end $$;
-- The team can take a post down.
drop policy if exists "team removes news" on public.news;
create policy "team removes news" on public.news for delete to authenticated using (public.is_team());
