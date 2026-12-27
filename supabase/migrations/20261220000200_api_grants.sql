-- Table privileges for the app's roles. Row-level security still decides which rows.
-- (This Supabase project does not grant table access to anon/authenticated by default.)

-- Public catalog: anyone can read
grant select on public.settings, public.delivery_windows, public.flowers, public.products to anon, authenticated;

-- Anyone can join a waitlist or opt out of receiving Messages
grant insert on public.zip_waitlist, public.product_waitlist, public.recipient_optouts to anon, authenticated;

-- Signed-in customers (and staff, via policies)
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.people, public.addresses to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_events to authenticated;
grant select on public.zip_waitlist, public.product_waitlist, public.recipient_optouts to authenticated;
grant select, insert, update, delete on public.inventory_items to authenticated;
grant insert, update, delete on public.settings, public.delivery_windows, public.flowers, public.products to authenticated;
