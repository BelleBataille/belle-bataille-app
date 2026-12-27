-- Let trusted server code (edge functions using the service role) move orders
-- through payment, while keeping the customer-only limits for everyone else.
create or replace function public.orders_guard_customer_edits()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_staff() then return new; end if;
  if old.status not in ('pending_payment', 'new', 'held') then
    raise exception 'This Message is already being made and can''t be changed.';
  end if;
  if new.status is distinct from old.status and new.status <> 'cancelled' then
    raise exception 'Customers can only cancel.';
  end if;
  if new.subtotal_cents <> old.subtotal_cents or new.delivery_cents <> old.delivery_cents
     or new.tip_cents <> old.tip_cents or new.customer_id is distinct from old.customer_id
     or new.stripe_payment_intent_id is distinct from old.stripe_payment_intent_id then
    raise exception 'Prices and payment can''t be changed here.';
  end if;
  return new;
end;
$$;
revoke execute on function public.orders_guard_customer_edits() from public, anon, authenticated;

-- Sender details for guest checkout (receipt + signature)
alter table public.orders add column if not exists sender_name text;
