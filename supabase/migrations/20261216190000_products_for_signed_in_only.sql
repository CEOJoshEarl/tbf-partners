-- products_for returns fee and payout rates. Only the signed-in portal calls it.
revoke execute on function public.products_for(text) from public, anon;
grant execute on function public.products_for(text) to authenticated, service_role;
