-- Visitors could not read products: the old policy called is_team(), which anon may not run.
drop policy if exists "anyone sees live products" on public.products;
create policy "visitors see active products" on public.products for select to anon using (active);
create policy "signed in users see active products" on public.products for select to authenticated using (active or public.is_team());
-- Visitors read only what the public pages show. No fee or payout columns, no writes.
revoke all on public.products from anon;
grant select (id, name, about, active, sort) on public.products to anon;
