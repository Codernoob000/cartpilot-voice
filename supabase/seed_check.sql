-- Seed check (plan section 5 / section 11). Run in the Supabase SQL editor after seed.sql.
-- Expected:
--   counts: shops 3, products 300, shop_prices 900, fees 3, offers 0
--   Blinkit   atta 7500, milk 20700, onions 9000
--   Zepto     atta 8000, milk 17500, onions 9500
--   Instamart atta 8300, milk 17200, onions 10000
--   fees: Blinkit 2500/15000, Swiggy Instamart 2000/15000, Zepto 3000/15000
-- If any number differs, the import is wrong.

select
  (select count(*) from shops)       as shops,
  (select count(*) from products)    as products,
  (select count(*) from shop_prices) as shop_prices,
  (select count(*) from fees)        as fees,
  (select count(*) from offers)      as offers;

select s.name as shop,
  max(sp.price_paise) filter (where p.name = 'atta')   as atta,
  max(sp.price_paise) filter (where p.name = 'milk')   as milk,
  max(sp.price_paise) filter (where p.name = 'onions') as onions
from shop_prices sp
join shops s on s.id = sp.shop_id
join products p on p.id = sp.product_id
where p.name in ('atta', 'milk', 'onions')
group by s.name
order by s.name;

select s.name as shop, f.delivery_fee_paise, f.free_above_paise, s.avg_delivery_min
from fees f join shops s on s.id = f.shop_id
order by s.name;
