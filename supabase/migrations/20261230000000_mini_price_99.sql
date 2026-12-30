-- Send a Message stays $99 (the $50 trial on Dec 29 was dropped Dec 30)
alter table public.settings alter column mini_price_cents set default 9900;
update public.settings set mini_price_cents = 9900, updated_at = now() where id = 1;
