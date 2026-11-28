"""Three per-shop CSVs -> seed.sql (Supabase) + src/data/fallback.ts (offline copy).

Run from the repo root:   python3 supabase/seed/import.py

No database key needed: this only writes files. Paste seed.sql into the
Supabase SQL editor after schema.sql. The script stops with an error if the
three files disagree on anything except price and the per-shop columns.
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEED_DIR = ROOT / "supabase" / "seed"
SEED_SQL = SEED_DIR / "seed.sql"
FALLBACK_TS = ROOT / "src" / "data" / "fallback.ts"

# Fixed ids so Supabase and the fallback agree on productId / shopId.
SHOPS = [
    {"id": 1, "slug": "blinkit", "name": "Blinkit", "file": "blinkit_dataset.csv"},
    {"id": 2, "slug": "instamart", "name": "Swiggy Instamart", "file": "instamart_dataset.csv"},
    {"id": 3, "slug": "zepto", "name": "Zepto", "file": "zepto_dataset.csv"},
]
SHARED = ["item", "category", "brand", "unit", "mrp_inr", "discount_pct",
          "rating", "review_count", "stock_qty", "in_stock", "aliases"]
PER_SHOP_CONST = ["delivery_fee_inr", "free_above_inr", "avg_delivery_min", "platform_rating"]
UNITS = {"kg", "litre", "pack", "piece", "dozen"}


def fail(msg):
    sys.exit(f"IMPORT FAILED: {msg}")


def paise(rupees):
    return round(float(rupees) * 100)


def product_id(code):
    return int(code.lstrip("P"))  # P001 -> 1


def load(shop):
    with open(SEED_DIR / shop["file"], newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    if len(rows) != 300:
        fail(f"{shop['file']}: expected 300 rows, got {len(rows)}")
    codes = [r["product_id"] for r in rows]
    if len(set(codes)) != 300:
        fail(f"{shop['file']}: duplicate product_id")
    for r in rows:
        if r["platform"] != shop["name"]:
            fail(f"{shop['file']} {r['product_id']}: platform is {r['platform']!r}")
        if not r["price_inr"] or not r["item"] or r["unit"] not in UNITS:
            fail(f"{shop['file']} {r['product_id']}: missing price/item or bad unit")
    for col in PER_SHOP_CONST:
        if len({r[col] for r in rows}) != 1:
            fail(f"{shop['file']}: {col} is not the same on every row")
    return {r["product_id"]: r for r in rows}


def sql_str(s):
    return "'" + s.replace("'", "''") + "'"


def sql_arr(items):
    return "'{}'::text[]" if not items else "array[" + ",".join(sql_str(a) for a in items) + "]::text[]"


def main():
    data = {s["slug"]: load(s) for s in SHOPS}
    base = data["blinkit"]

    # Same products, same shared columns, in all three files.
    for s in SHOPS[1:]:
        other = data[s["slug"]]
        if set(other) != set(base):
            fail(f"{s['file']}: product_id set differs from blinkit")
        for code, r in base.items():
            for col in SHARED:
                if other[code][col] != r[col]:
                    fail(f"{code} {col}: blinkit={r[col]!r} {s['slug']}={other[code][col]!r}")

    products, prices, shops, fees = [], [], [], []
    for code in sorted(base, key=product_id):
        r = base[code]
        products.append({
            "id": product_id(code), "code": code, "name": r["item"].strip().lower(),
            "category": r["category"], "brand": r["brand"], "unit": r["unit"],
            "aliases": [a.strip().lower() for a in r["aliases"].split("|") if a.strip()],
            "mrpPaise": paise(r["mrp_inr"]), "discountPct": float(r["discount_pct"]),
            "rating": float(r["rating"]), "reviewCount": int(r["review_count"]),
        })
    for s in SHOPS:
        rows = data[s["slug"]]
        first = next(iter(rows.values()))
        shops.append({"id": s["id"], "name": s["name"], "slug": s["slug"],
                      "avgDeliveryMin": int(first["avg_delivery_min"]),
                      "platformRating": float(first["platform_rating"])})
        fees.append({"shopId": s["id"], "deliveryFeePaise": paise(first["delivery_fee_inr"]),
                     "freeAbovePaise": paise(first["free_above_inr"])})
        for code in sorted(rows, key=product_id):
            r = rows[code]
            prices.append({"shopId": s["id"], "productId": product_id(code),
                           "pricePaise": paise(r["price_inr"]), "stockQty": int(r["stock_qty"]),
                           "inStock": r["in_stock"].strip().lower() == "yes"})

    check(products, prices, fees)
    write_sql(shops, products, prices, fees)
    write_fallback(shops, products, prices, fees)
    print(f"OK: {len(shops)} shops, {len(products)} products, {len(prices)} prices, "
          f"{len(fees)} fee rows, 0 offers")
    print(f"wrote {SEED_SQL.relative_to(ROOT)} and {FALLBACK_TS.relative_to(ROOT)}")


def check(products, prices, fees):
    """Seed check from plan section 5: if any number differs, the import is wrong."""
    pid = {p["name"]: p["id"] for p in products}
    price = {(x["shopId"], x["productId"]): x["pricePaise"] for x in prices}
    expected = {1: (7500, 20700, 9000), 3: (8000, 17500, 9500), 2: (8300, 17200, 10000)}
    for shop_id, (atta, milk, onions) in expected.items():
        got = (price[shop_id, pid["atta"]], price[shop_id, pid["milk"]], price[shop_id, pid["onions"]])
        if got != (atta, milk, onions):
            fail(f"seed check shop {shop_id}: atta/milk/onions {got} != {(atta, milk, onions)}")
    want_fees = {1: (2500, 15000), 2: (2000, 15000), 3: (3000, 15000)}
    for f in fees:
        if (f["deliveryFeePaise"], f["freeAbovePaise"]) != want_fees[f["shopId"]]:
            fail(f"seed check fees shop {f['shopId']}: {f}")
    if len(products) != 300 or len(prices) != 900 or len(fees) != 3:
        fail("seed counts wrong")


def write_sql(shops, products, prices, fees):
    out = ["-- GENERATED by supabase/seed/import.py — do not edit by hand.",
           "-- Run after schema.sql. Safe to re-run: it clears and reloads all five tables.",
           "begin;",
           "truncate offers, fees, shop_prices, products, shops restart identity cascade;", ""]
    out.append("insert into shops (id, name, slug, avg_delivery_min, platform_rating) values")
    out.append(",\n".join(f"  ({s['id']}, {sql_str(s['name'])}, {sql_str(s['slug'])}, "
                          f"{s['avgDeliveryMin']}, {s['platformRating']})" for s in shops) + ";\n")
    out.append("insert into products (id, product_code, name, category, brand, unit, aliases, "
               "mrp_paise, discount_pct, rating, review_count) values")
    out.append(",\n".join(
        f"  ({p['id']}, {sql_str(p['code'])}, {sql_str(p['name'])}, {sql_str(p['category'])}, "
        f"{sql_str(p['brand'])}, {sql_str(p['unit'])}, {sql_arr(p['aliases'])}, {p['mrpPaise']}, "
        f"{p['discountPct']}, {p['rating']}, {p['reviewCount']})" for p in products) + ";\n")
    out.append("insert into shop_prices (shop_id, product_id, price_paise, stock_qty, in_stock) values")
    out.append(",\n".join(
        f"  ({x['shopId']}, {x['productId']}, {x['pricePaise']}, {x['stockQty']}, "
        f"{'true' if x['inStock'] else 'false'})" for x in prices) + ";\n")
    out.append("insert into fees (shop_id, delivery_fee_paise, free_above_paise) values")
    out.append(",\n".join(f"  ({f['shopId']}, {f['deliveryFeePaise']}, {f['freeAbovePaise']})"
                          for f in fees) + ";\n")
    out += ["-- explicit ids above, so move the sequences past them",
            "select setval('shops_id_seq', (select max(id) from shops));",
            "select setval('products_id_seq', (select max(id) from products));",
            "commit;", ""]
    SEED_SQL.write_text("\n".join(out), encoding="utf-8")


def write_fallback(shops, products, prices, fees):
    def js(v):
        return json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    lines = [
        "// GENERATED by supabase/seed/import.py from the three per-shop CSVs — do not edit by hand.",
        "// Bundled copy of the catalog, used by src/lib/catalog.ts when Supabase is unreachable.",
        "// Mock data. Money is integer paise.",
        "",
        "export interface FallbackShop { id: number; name: string; slug: string; avgDeliveryMin: number; platformRating: number }",
        "export interface FallbackProduct { id: number; code: string; name: string; category: string; brand: string; unit: string; aliases: string[]; mrpPaise: number; discountPct: number; rating: number; reviewCount: number }",
        "export interface FallbackPrice { shopId: number; productId: number; pricePaise: number; stockQty: number; inStock: boolean }",
        "export interface FallbackFee { shopId: number; deliveryFeePaise: number; freeAbovePaise: number }",
        "",
        f"export const shops: FallbackShop[] = {js(shops)};",
        "",
        "export const fees: FallbackFee[] = " + js(fees) + ";",
        "",
        "export const products: FallbackProduct[] = [",
        *[f"  {js(p)}," for p in products],
        "];",
        "",
        "export const prices: FallbackPrice[] = [",
        *[f"  {js(x)}," for x in prices],
        "];",
        "",
    ]
    FALLBACK_TS.parent.mkdir(parents=True, exist_ok=True)
    FALLBACK_TS.write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
