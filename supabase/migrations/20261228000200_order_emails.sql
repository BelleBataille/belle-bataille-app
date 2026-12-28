-- Customer emails at order milestones (confirmation, studio photo, delivered).
alter table public.orders add column if not exists emails_sent text[] not null default '{}';

create or replace function public.orders_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('new', 'arranged', 'delivered') then
    perform net.http_post(
      url := 'https://kphqpwcvfrqyctkfrsjv.supabase.co/functions/v1/notify-order',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := jsonb_build_object('order_id', new.id, 'event', new.status)
    );
  end if;
  return new;
end;
$$;
revoke execute on function public.orders_notify() from public, anon, authenticated;

drop trigger if exists orders_notify on public.orders;
create trigger orders_notify after update of status on public.orders
for each row execute function public.orders_notify();
