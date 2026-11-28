-- CartPilot Voice — Supabase schema (Implementation Plan V2, section 5)
-- Run once in the Supabase SQL editor, then run seed/seed.sql.
-- All money is integer paise (rupees x 100).

create table if not exists shops (
  id serial primary key,
  name text unique not null,   -- Blinkit, Zepto, Swiggy Instamart
  slug text unique not null,   -- blinkit, zepto, instamart
  avg_delivery_min int,
  platform_rating numeric
);

create table if not exists products (
  id serial primary key,
  product_code text unique not null,  -- P001...
  name text not null,                 -- atta, milk, onions...
  category text,
  brand text,
  unit text not null,                 -- kg, litre, pack, piece, dozen
  aliases text[] default '{}',
  mrp_paise int,
  discount_pct numeric,
  rating numeric,
  review_count int
);

create table if not exists shop_prices (
  id serial primary key,
  shop_id int references shops(id),
  product_id int references products(id),
  price_paise int not null,
  stock_qty int not null default 0,
  in_stock boolean not null default true,
  updated_at timestamptz default now(),
  unique (shop_id, product_id)
);

create table if not exists fees (
  id serial primary key,
  shop_id int references shops(id) unique,
  delivery_fee_paise int not null default 0,
  free_above_paise int not null default 0,
  handling_fee_paise int not null default 0,
  small_cart_fee_paise int not null default 0,
  small_cart_threshold_paise int not null default 0,
  surge_multiplier numeric not null default 1.0
);

create table if not exists offers (
  id serial primary key,
  shop_id int references shops(id),
  description text not null,
  discount_type text not null, -- flat, percent
  value int not null
);

-- Data API access: SELECT only. New Supabase projects do not auto-grant table access,
-- so grant read explicitly. No insert/update/delete grant for anon.
grant usage on schema public to anon, authenticated;
grant select on shops, products, shop_prices, fees, offers to anon, authenticated;

-- RLS: read-open, write-closed. No write policy for the anon key.
alter table shops enable row level security;
alter table products enable row level security;
alter table shop_prices enable row level security;
alter table fees enable row level security;
alter table offers enable row level security;

drop policy if exists "public read" on shops;
drop policy if exists "public read" on products;
drop policy if exists "public read" on shop_prices;
drop policy if exists "public read" on fees;
drop policy if exists "public read" on offers;

create policy "public read" on shops for select using (true);
create policy "public read" on products for select using (true);
create policy "public read" on shop_prices for select using (true);
create policy "public read" on fees for select using (true);
create policy "public read" on offers for select using (true);
