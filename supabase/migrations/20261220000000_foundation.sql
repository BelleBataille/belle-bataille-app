-- Belle Bataille — Phase 1 foundation
-- Accounts, settings, flowers, delivery windows, orders, inventory, shop products.
-- Business rules live in the database so the app, the studio dashboard and any
-- future tool all enforce the same thing.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('customer', 'associate', 'admin');

create type public.order_status as enum (
  'pending_payment',   -- created, Stripe payment not confirmed yet
  'held',              -- paid, card message flagged, waiting for studio review
  'new',               -- paid, card not printed yet (customer can still edit/cancel)
  'card_printed',      -- card printed; no refunds from here on
  'arranged',          -- arranged, photo sent to customer
  'out_for_delivery',
  'delivered',
  'retry',             -- nobody home and no safe drop; one free retry next window
  'undeliverable',     -- retry failed; store credit issued
  'cancelled',
  'refunded'
);

create type public.delivered_by as enum ('driver', 'courier');
create type public.inventory_kind as enum ('flower', 'supply');
create type public.product_status as enum ('active', 'coming_soon', 'hidden');

-- ---------------------------------------------------------------------------
-- Profiles (one per signed-in user; guests have no profile)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  first_name    text,
  handle        text unique check (handle ~ '^[a-z0-9_.]{2,30}$'),
  birthday_md   text check (birthday_md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  phone         text,
  avatar_path   text,
  role          public.user_role not null default 'customer',
  is_customer   boolean not null default false,   -- true after first paid order: unlocks Social posting
  muted_until   timestamptz,                       -- Social: 3 valid reports = muted
  created_at    timestamptz not null default now()
);

-- People the customer sends to, with dates for 7-day reminders
create table public.people (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  occasion    text not null default 'Birthday',
  date_md     text not null check (date_md ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
  remind      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.addresses (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references public.profiles (id) on delete cascade,
  label           text,
  recipient_name  text not null,
  street          text not null,
  unit            text,
  zip             text not null check (zip ~ '^[0-9]{5}$'),
  recipient_phone text,
  delivery_notes  text,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Settings (single row). The studio changes these in the dashboard.
-- ---------------------------------------------------------------------------
create table public.settings (
  id                  int primary key default 1 check (id = 1),
  accepting_orders    boolean not null default true,     -- "Pause orders" switch
  courier_enabled     boolean not null default false,    -- "Courier backup" switch
  daily_cap           int not null default 50 check (daily_cap > 0),
  same_day_cutoff     time not null default '17:00',
  closed_weekdays     int[] not null default '{1}',      -- 0 = Sunday … 6 = Saturday; 1 = Monday
  booking_days_ahead  int not null default 30,
  delivery_zips       text[] not null default '{33301,33304,33316}',
  mini_price_cents    int not null default 9900,
  delivery_fee_cents  int not null default 1000,
  tip_options_cents   int[] not null default '{0,500,1000,1500}',
  max_message_length  int not null default 140,
  timezone            text not null default 'America/New_York',
  updated_at          timestamptz not null default now()
);

create table public.delivery_windows (
  id         text primary key,             -- 'a', 'b', 'c'
  label      text not null,                -- '10–2'
  starts_at  time not null,
  ends_at    time not null,
  cap        int not null check (cap >= 0),
  sort       int not null default 0
);

create table public.flowers (
  id              text primary key,         -- 'roses'
  name            text not null,
  description     text not null,
  image_path      text,
  stems_per_mini  int not null default 1 check (stems_per_mini > 0),
  active          boolean not null default true,
  sort            int not null default 0
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id                        bigint generated always as identity (start with 1001) primary key,
  code                      text generated always as ('BB-' || id::text) stored unique,
  customer_id               uuid references public.profiles (id) on delete set null,
  guest_email               text,
  guest_phone               text,

  -- the card
  message                   text not null check (char_length(message) between 1 and 500),
  signed_as                 text,             -- null = anonymous (requires customer_id)
  flower_id                 text not null references public.flowers (id),

  -- delivery
  recipient_name            text not null,
  street                    text not null,
  unit                      text,
  zip                       text not null check (zip ~ '^[0-9]{5}$'),
  recipient_phone           text,
  delivery_notes            text,
  delivery_date             date not null,
  window_id                 text not null references public.delivery_windows (id),

  -- money (cents)
  subtotal_cents            int not null,
  delivery_cents            int not null,
  tip_cents                 int not null default 0 check (tip_cents >= 0),
  total_cents               int generated always as (subtotal_cents + delivery_cents + tip_cents) stored,
  stripe_payment_intent_id  text unique,
  store_credit_cents        int not null default 0,

  -- studio
  status                    public.order_status not null default 'pending_payment',
  held_reason               text,
  delivered_by              public.delivered_by,
  arrangement_photo_path    text,
  delivery_photo_path       text,
  retry_count               int not null default 0 check (retry_count between 0 and 1),

  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),

  constraint contact_required check (customer_id is not null or guest_email is not null or guest_phone is not null),
  constraint anonymous_needs_account check (signed_as is not null or customer_id is not null)
);

create index orders_day_window_idx on public.orders (delivery_date, window_id);
create index orders_status_idx on public.orders (status);
create index orders_customer_idx on public.orders (customer_id);

create table public.order_events (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status   public.order_status not null,
  actor_id    uuid references public.profiles (id),
  note        text,
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id);

-- Recipients who opted out: never deliver another Message to them.
-- Stored as normalized keys (digits-only phone, or lowercased street + zip).
create table public.recipient_optouts (
  id          uuid primary key default gen_random_uuid(),
  phone_key   text,
  address_key text,
  created_at  timestamptz not null default now(),
  check (phone_key is not null or address_key is not null)
);
create index optouts_phone_idx on public.recipient_optouts (phone_key);
create index optouts_address_idx on public.recipient_optouts (address_key);

-- People outside the delivery zone who want to know when it expands
create table public.zip_waitlist (
  id          uuid primary key default gen_random_uuid(),
  zip         text not null check (zip ~ '^[0-9]{5}$'),
  email       text,
  user_id     uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Inventory and shop
-- ---------------------------------------------------------------------------
create table public.inventory_items (
  id           text primary key,
  name         text not null,
  kind         public.inventory_kind not null,
  flower_id    text references public.flowers (id),
  unit         text not null default 'each',
  on_hand      numeric not null default 0,
  per_order    numeric not null default 0,   -- supplies used per order (flowers use flowers.stems_per_mini)
  reorder_at   numeric not null default 0,
  restock_batch numeric not null default 0,
  best_by      date,
  updated_at   timestamptz not null default now()
);

create table public.products (
  id           text primary key,
  name         text not null,
  description  text,
  price_cents  int,
  sizes        text[] not null default '{}',
  image_path   text,
  status       public.product_status not null default 'active',
  sort         int not null default 0
);

create table public.product_waitlist (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references public.products (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('associate', 'admin'));
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Orders that hold a slot (paid or waiting on payment for under 15 minutes)
create or replace function public.order_holds_slot(o public.orders)
returns boolean language sql stable set search_path = public as $$
  select o.status not in ('cancelled', 'refunded', 'undeliverable')
     and not (o.status = 'pending_payment' and o.created_at < now() - interval '15 minutes');
$$;

create or replace function public.slots_left(p_date date, p_window text)
returns int language sql stable security definer set search_path = public as $$
  select least(
    (select w.cap from public.delivery_windows w where w.id = p_window)
      - (select count(*) from public.orders o where o.delivery_date = p_date and o.window_id = p_window and public.order_holds_slot(o)),
    (select s.daily_cap from public.settings s where s.id = 1)
      - (select count(*) from public.orders o where o.delivery_date = p_date and public.order_holds_slot(o))
  )::int;
$$;

-- Why an order can't be booked, or 'ok'. The app shows these to customers.
create or replace function public.booking_check(p_date date, p_window text, p_zip text, p_flower text)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  s public.settings;
  local_now timestamp;
  today date;
begin
  select * into s from public.settings where id = 1;
  local_now := now() at time zone s.timezone;
  today := local_now::date;

  if not s.accepting_orders then return 'paused'; end if;
  if p_zip is null or not (p_zip = any (s.delivery_zips)) then return 'outside_zone'; end if;
  if p_date < today then return 'date_past'; end if;
  if p_date > today + s.booking_days_ahead then return 'too_far_ahead'; end if;
  if extract(dow from p_date)::int = any (s.closed_weekdays) then return 'closed_day'; end if;
  if p_date = today and local_now::time >= s.same_day_cutoff then return 'past_cutoff'; end if;
  if not exists (select 1 from public.flowers f where f.id = p_flower and f.active) then return 'flower_unavailable'; end if;
  if not exists (select 1 from public.delivery_windows w where w.id = p_window) then return 'bad_window'; end if;
  if p_date = today and local_now::time >= (select w.ends_at from public.delivery_windows w where w.id = p_window) - interval '1 hour' then
    return 'window_passed';
  end if;
  if public.slots_left(p_date, p_window) <= 0 then return 'window_full'; end if;
  return 'ok';
end;
$$;

-- Availability for the app's day/window picker
create or replace function public.window_availability(p_date date)
returns table (window_id text, label text, slots_left int, status text)
language sql stable security definer set search_path = public as $$
  select w.id, w.label, greatest(public.slots_left(p_date, w.id), 0),
         public.booking_check(p_date, w.id, (select s.delivery_zips[1] from public.settings s where s.id = 1), (select f.id from public.flowers f where f.active order by f.sort limit 1))
  from public.delivery_windows w
  order by w.sort;
$$;

create or replace function public.is_opted_out(p_phone text, p_street text, p_zip text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.recipient_optouts r
    where (p_phone is not null and r.phone_key = regexp_replace(p_phone, '\D', '', 'g'))
       or (r.address_key = lower(regexp_replace(coalesce(p_street, ''), '\s+', ' ', 'g')) || '|' || coalesce(p_zip, ''))
  );
$$;

-- Keep updated_at fresh and log every status change
create or replace function public.orders_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.order_events (order_id, from_status, to_status, actor_id)
    values (new.id, old.status, new.status, auth.uid());
    -- first paid order makes the customer a member of Social
    if old.status = 'pending_payment' and new.customer_id is not null then
      update public.profiles set is_customer = true where id = new.customer_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger orders_touch before update on public.orders
for each row execute function public.orders_touch();

-- Customers may only edit the card/delivery or cancel while status is 'new' (before printing)
create or replace function public.orders_guard_customer_edits()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_staff() then return new; end if;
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

create trigger orders_guard before update on public.orders
for each row execute function public.orders_guard_customer_edits();

-- New users get a profile row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name) values (new.id, new.raw_user_meta_data ->> 'first_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.people            enable row level security;
alter table public.addresses         enable row level security;
alter table public.settings          enable row level security;
alter table public.delivery_windows  enable row level security;
alter table public.flowers           enable row level security;
alter table public.orders            enable row level security;
alter table public.order_events      enable row level security;
alter table public.recipient_optouts enable row level security;
alter table public.zip_waitlist      enable row level security;
alter table public.inventory_items   enable row level security;
alter table public.products          enable row level security;
alter table public.product_waitlist  enable row level security;

-- Profiles: you see and edit your own; staff see all; only admins change roles
create policy "own profile read"   on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create or replace function public.profiles_guard_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (new.role is distinct from old.role or new.is_customer is distinct from old.is_customer or new.muted_until is distinct from old.muted_until) then
    raise exception 'Not allowed.';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
for each row execute function public.profiles_guard_role();

create policy "own people" on public.people for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own addresses" on public.addresses for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Public catalog: anyone (including guests) can read
create policy "read settings" on public.settings for select using (true);
create policy "admin settings" on public.settings for update using (public.is_admin()) with check (public.is_admin());
create policy "read windows" on public.delivery_windows for select using (true);
create policy "admin windows" on public.delivery_windows for all using (public.is_admin()) with check (public.is_admin());
create policy "read flowers" on public.flowers for select using (true);
create policy "staff flowers" on public.flowers for all using (public.is_staff()) with check (public.is_staff());
create policy "read products" on public.products for select using (status <> 'hidden' or public.is_staff());
create policy "staff products" on public.products for all using (public.is_staff()) with check (public.is_staff());

-- Orders: customers see their own; staff see and work all.
-- Orders are created by the server (Stripe payment function), never directly by the app.
create policy "own orders read" on public.orders for select using (customer_id = auth.uid() or public.is_staff());
create policy "own orders edit" on public.orders for update using (customer_id = auth.uid() or public.is_staff())
  with check (customer_id = auth.uid() or public.is_staff());

create policy "order events read" on public.order_events for select
  using (public.is_staff() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));

-- Opt-outs and waitlists: anyone can add; only staff can read
create policy "add optout" on public.recipient_optouts for insert with check (true);
create policy "staff optouts" on public.recipient_optouts for select using (public.is_staff());
create policy "add zip waitlist" on public.zip_waitlist for insert with check (user_id is null or user_id = auth.uid());
create policy "staff zip waitlist" on public.zip_waitlist for select using (public.is_staff());
create policy "add product waitlist" on public.product_waitlist for insert with check (user_id is null or user_id = auth.uid());
create policy "staff product waitlist" on public.product_waitlist for select using (public.is_staff());

-- Inventory: staff only
create policy "staff inventory" on public.inventory_items for all using (public.is_staff()) with check (public.is_staff());

-- Internal helpers are not callable from the app
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.orders_touch() from public, anon, authenticated;
revoke execute on function public.orders_guard_customer_edits() from public, anon, authenticated;
revoke execute on function public.profiles_guard_role() from public, anon, authenticated;

grant execute on function public.slots_left(date, text) to anon, authenticated;
grant execute on function public.booking_check(date, text, text, text) to anon, authenticated;
grant execute on function public.window_availability(date) to anon, authenticated;
