-- Seed check (plan section 5 / section 11). Run in the Supabase SQL editor after seed.sql.
-- One result table: every row must say PASS. If any row says FAIL, the import is wrong.

with prices as (
  select s.name as shop, p.name as item, sp.price_paise
  from shop_prices sp
  join shops s on s.id = sp.shop_id
  join products p on p.id = sp.product_id
  where p.name in ('atta', 'milk', 'onions')
),
checks(label, got, want) as (
  select 'count shops',       (select count(*) from shops)::text,       '3' union all
  select 'count products',    (select count(*) from products)::text,    '300' union all
  select 'count shop_prices', (select count(*) from shop_prices)::text, '900' union all
  select 'count fees',        (select count(*) from fees)::text,        '3' union all
  select 'count offers',      (select count(*) from offers)::text,      '0' union all
  select 'Blinkit atta/milk/onions',
    (select string_agg(price_paise::text, '/' order by item) from prices where shop = 'Blinkit'),
    '7500/20700/9000' union all
  select 'Zepto atta/milk/onions',
    (select string_agg(price_paise::text, '/' order by item) from prices where shop = 'Zepto'),
    '8000/17500/9500' union all
  select 'Instamart atta/milk/onions',
    (select string_agg(price_paise::text, '/' order by item) from prices where shop = 'Swiggy Instamart'),
    '8300/17200/10000' union all
  select 'fee ' || s.name,
    f.delivery_fee_paise || '/' || f.free_above_paise || ' eta ' || s.avg_delivery_min,
    case s.name when 'Blinkit' then '2500/15000 eta 18'
                when 'Swiggy Instamart' then '2000/15000 eta 22'
                when 'Zepto' then '3000/15000 eta 15' end
  from fees f join shops s on s.id = f.shop_id
)
select case when got = want then 'PASS' else 'FAIL' end as result, label, got, want
from checks;
