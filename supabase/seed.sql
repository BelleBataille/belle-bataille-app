-- Belle Bataille — starting data (settled Dec 19–20, 2026)

insert into public.settings (id) values (1) on conflict (id) do nothing;

insert into public.delivery_windows (id, label, starts_at, ends_at, cap, sort) values
  ('a', '10–2',   '10:00', '14:00', 20, 1),
  ('b', '2–6',    '14:00', '18:00', 20, 2),
  ('c', '6–9 pm', '18:00', '21:00', 10, 3)
on conflict (id) do update set label = excluded.label, starts_at = excluded.starts_at, ends_at = excluded.ends_at, cap = excluded.cap, sort = excluded.sort;

-- Stems per mini are placeholders until Jen confirms them.
insert into public.flowers (id, name, description, stems_per_mini, sort) values
  ('roses',    'Roses',            'Red garden roses',        5, 1),
  ('orchids',  'Orchids',          'White orchids',           1, 2),
  ('lily',     'Calla Lily',       'Yellow calla lilies',     3, 3),
  ('paradise', 'Bird of Paradise', 'Orange + blue, tropical', 2, 4)
on conflict (id) do update set name = excluded.name, description = excluded.description, sort = excluded.sort;

insert into public.inventory_items (id, name, kind, flower_id, unit, per_order, reorder_at, restock_batch) values
  ('roses',    'Roses',              'flower', 'roses',    'stems', 0,   40, 100),
  ('orchids',  'Orchids',            'flower', 'orchids',  'stems', 0,    6,  10),
  ('lily',     'Calla Lily',         'flower', 'lily',     'stems', 0,   15,  30),
  ('paradise', 'Bird of Paradise',   'flower', 'paradise', 'stems', 0,    8,  20),
  ('cards',    'Card stock (4 × 3)', 'supply', null,       'each',  1,   60, 250),
  ('envelopes','Logo envelopes',     'supply', null,       'each',  1,   60, 250),
  ('wrap',     'Wrap sheets',        'supply', null,       'each',  1,   40, 100),
  ('ribbon',   'Black ribbon',       'supply', null,       'yds',   0.5, 20,  50),
  ('tags',     'Gold hang tags',     'supply', null,       'each',  1,   80, 250),
  ('ink',      'Card printer ink',   'supply', null,       'each',  0,    2,   2)
on conflict (id) do nothing;

insert into public.products (id, name, description, price_cents, sizes, status, sort) values
  ('comfort-hoodie', 'Comfort Line Hoodie', 'Butter yellow', 7500, '{S,M,L}', 'active', 1),
  ('comfort-pants',  'Comfort Line Pants',  'Butter yellow', 7500, '{S,M,L}', 'active', 2),
  ('flower-elixir',  'Flower Élixir',       'Coming soon',   null, '{}',      'coming_soon', 3)
on conflict (id) do nothing;
