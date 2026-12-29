-- Send a Message price lowered from $99 to $50 (Dec 29, 2026)
alter table public.settings alter column mini_price_cents set default 5000;
update public.settings set mini_price_cents = 5000, updated_at = now() where id = 1;
