-- Delivery fee raised to $15 (decided Dec 25, 2026)
alter table public.settings alter column delivery_fee_cents set default 1500;
update public.settings set delivery_fee_cents = 1500 where id = 1;
