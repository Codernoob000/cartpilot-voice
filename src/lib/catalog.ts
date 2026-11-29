// Data layer — the only way the engine and the frontend read catalog data.
// Reads Supabase when configured; if it is not configured or does not answer,
// falls back to the bundled copy of the same three CSVs (src/data/fallback.ts),
// so the worked example still gives ₹412 with no keys and no network.
// All money is integer paise. Shapes follow plan section 6.

import { selectRows, supabaseConfigured } from "./supabase";
import * as fallback from "../data/fallback";

export interface Shop { id: number; name: string; slug: string; etaMin: number; platformRating: number }
export interface Product { id: number; code: string; name: string; unit: string; category: string; brand: string; aliases: string[] }
/** Section 6 "Price row". */
export interface PriceRow { shop: string; productId: number; pricePaise: number; inStock: boolean }
/** Section 6 "Fee rule". Fee applies only when the card subtotal is below freeAbovePaise. */
export interface FeeRule { shop: string; deliveryFeePaise: number; freeAbovePaise: number }
export interface Offer { shop: string; description: string; discountType: "flat" | "percent"; value: number }

export type CatalogSource = "supabase" | "fallback";
let lastSource: CatalogSource = supabaseConfigured ? "supabase" : "fallback";
/** Where the most recent read came from — lets the UI say "offline copy" if needed. */
export const catalogSource = (): CatalogSource => lastSource;

let warned = false;
async function withFallback<T>(fromSupabase: () => Promise<T>, fromFallback: () => T): Promise<T> {
  if (supabaseConfigured) {
    try {
      const out = await fromSupabase();
      lastSource = "supabase";
      return out;
    } catch (err) {
      if (!warned) { console.warn("[catalog] Supabase unreachable, using bundled fallback:", err); warned = true; }
    }
  }
  lastSource = "fallback";
  return fromFallback();
}

const fbShopName = new Map(fallback.shops.map((s) => [s.id, s.name]));

// ---------- shops (ETA + ratings for the proposal cards) ----------

let shopsCache: Shop[] | null = null;
export async function getShops(): Promise<Shop[]> {
  if (shopsCache) return shopsCache;
  shopsCache = await withFallback(
    async () => {
      const rows = await selectRows<{ id: number; name: string; slug: string; avg_delivery_min: number; platform_rating: number }>(
        "shops", "select=id,name,slug,avg_delivery_min,platform_rating&order=id");
      return rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, etaMin: r.avg_delivery_min, platformRating: Number(r.platform_rating) }));
    },
    () => fallback.shops.map((s) => ({ id: s.id, name: s.name, slug: s.slug, etaMin: s.avgDeliveryMin, platformRating: s.platformRating })),
  );
  return shopsCache;
}

// ---------- prices ----------

/** Price rows for the given product ids, one per shop per product. Never cached: the
 *  engine's double-check re-reads prices before proposing. */
export async function getPrices(productIds: number[]): Promise<PriceRow[]> {
  const ids = [...new Set(productIds)].filter(Number.isInteger);
  if (ids.length === 0) return [];
  return withFallback(
    async () => {
      const rows = await selectRows<{ product_id: number; price_paise: number; in_stock: boolean; shops: { name: string } }>(
        "shop_prices", `select=product_id,price_paise,in_stock,shops(name)&product_id=in.(${ids.join(",")})`);
      return rows.map((r) => ({ shop: r.shops.name, productId: r.product_id, pricePaise: r.price_paise, inStock: r.in_stock }));
    },
    () => {
      const want = new Set(ids);
      return fallback.prices
        .filter((p) => want.has(p.productId))
        .map((p) => ({ shop: fbShopName.get(p.shopId)!, productId: p.productId, pricePaise: p.pricePaise, inStock: p.inStock }));
    },
  );
}

// ---------- fees ----------

/** Fee rules. Pass a shop id for one shop's rule; omit it for all three. */
export async function getFees(shopId?: number): Promise<FeeRule[]> {
  return withFallback(
    async () => {
      const filter = shopId === undefined ? "" : `&shop_id=eq.${shopId}`;
      const rows = await selectRows<{ delivery_fee_paise: number; free_above_paise: number; shops: { name: string } }>(
        "fees", `select=delivery_fee_paise,free_above_paise,shops(name)${filter}`);
      return rows.map((r) => ({ shop: r.shops.name, deliveryFeePaise: r.delivery_fee_paise, freeAbovePaise: r.free_above_paise }));
    },
    () => fallback.fees
      .filter((f) => shopId === undefined || f.shopId === shopId)
      .map((f) => ({ shop: fbShopName.get(f.shopId)!, deliveryFeePaise: f.deliveryFeePaise, freeAbovePaise: f.freeAbovePaise })),
  );
}

// ---------- offers (table starts empty — no offer columns in the data) ----------

export async function getOffers(shopId?: number): Promise<Offer[]> {
  return withFallback(
    async () => {
      const filter = shopId === undefined ? "" : `&shop_id=eq.${shopId}`;
      const rows = await selectRows<{ description: string; discount_type: "flat" | "percent"; value: number; shops: { name: string } }>(
        "offers", `select=description,discount_type,value,shops(name)${filter}`);
      return rows.map((r) => ({ shop: r.shops.name, description: r.description, discountType: r.discount_type, value: r.value }));
    },
    () => [],
  );
}

// ---------- products ----------

let productsCache: Product[] | null = null;
/** All 300 products (name + aliases), cached. The engine's matcher can use this directly. */
export async function getProducts(): Promise<Product[]> {
  if (productsCache) return productsCache;
  productsCache = await withFallback(
    async () => {
      const rows = await selectRows<{ id: number; product_code: string; name: string; unit: string; category: string; brand: string; aliases: string[] }>(
        "products", "select=id,product_code,name,unit,category,brand,aliases&order=id");
      return rows.map((r) => ({ id: r.id, code: r.product_code, name: r.name, unit: r.unit, category: r.category, brand: r.brand, aliases: r.aliases ?? [] }));
    },
    () => fallback.products.map((p) => ({ id: p.id, code: p.code, name: p.name, unit: p.unit, category: p.category, brand: p.brand, aliases: p.aliases })),
  );
  return productsCache;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** Simple name + alias search: exact match first, then word-prefix, then substring.
 *  The engine owns fuzzy matching; this is a plain lookup helper. */
export async function searchProducts(text: string, limit = 10): Promise<Product[]> {
  const q = norm(text);
  if (!q) return [];
  const scored: { p: Product; score: number }[] = [];
  for (const p of await getProducts()) {
    let best = 0;
    for (const term of [p.name, ...p.aliases].map(norm)) {
      if (term === q) best = Math.max(best, 3);
      else if (term.split(" ").some((w) => w.startsWith(q)) || q.split(" ").some((w) => w.length > 2 && term.startsWith(w))) best = Math.max(best, 2);
      else if (term.includes(q)) best = Math.max(best, 1);
    }
    if (best > 0) scored.push({ p, score: best });
  }
  return scored.sort((a, b) => b.score - a.score || a.p.id - b.p.id).slice(0, limit).map((x) => x.p);
}
