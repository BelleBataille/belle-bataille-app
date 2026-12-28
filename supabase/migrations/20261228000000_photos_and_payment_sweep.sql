-- 1) Private storage for arrangement and delivery photos. Staff upload and view.
insert into storage.buckets (id, name, public)
values ('order-photos', 'order-photos', false)
on conflict (id) do nothing;

create policy "staff upload order photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'order-photos' and public.is_staff());
create policy "staff read order photos" on storage.objects for select to authenticated
  using (bucket_id = 'order-photos' and public.is_staff());
create policy "staff replace order photos" on storage.objects for update to authenticated
  using (bucket_id = 'order-photos' and public.is_staff());

-- 2) Payment safety net: every 5 minutes, confirm any order whose Stripe payment
--    succeeded but whose app never reported back (e.g. the app was closed).
create extension if not exists pg_net;
create extension if not exists pg_cron;

select cron.schedule(
  'sweep-paid-orders',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://kphqpwcvfrqyctkfrsjv.supabase.co/functions/v1/confirm-order',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{"sweep": true}'::jsonb
     ); $$
);
