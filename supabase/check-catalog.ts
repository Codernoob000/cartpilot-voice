// Seed check through the data layer (catalog.ts). Sync 2 demo.
//   Fallback only:  npx tsx supabase/check-catalog.ts
//   Supabase:       VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npx tsx supabase/check-catalog.ts
// Exits 1 if any number differs from plan section 5.

import { getPrices, getFees, getShops, getOffers, searchProducts, catalogSource } from "../src/lib/catalog";

const expectedPrices: Record<string, [number, number, number]> = {
  Blinkit: [7500, 20700, 9000],
  Zepto: [8000, 17500, 9500],
  "Swiggy Instamart": [8300, 17200, 10000],
};
const expectedFees: Record<string, [number, number]> = {
  Blinkit: [2500, 15000],
  "Swiggy Instamart": [2000, 15000],
  Zepto: [3000, 15000],
};
const expectedEta: Record<string, number> = { Blinkit: 18, "Swiggy Instamart": 22, Zepto: 15 };

let ok = true;
const check = (label: string, got: unknown, want: unknown) => {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (!pass) ok = false;
  console.log(`${pass ? "PASS" : "FAIL"}  ${label}: ${JSON.stringify(got)}${pass ? "" : `  (want ${JSON.stringify(want)})`}`);
};

async function main() {
  const [atta] = await searchProducts("gehu atta");
  const [milk] = await searchProducts("doodh");
  const [onions] = await searchProducts("pyaaz");
  check("search gehu atta / doodh / pyaaz", [atta?.code, milk?.code, onions?.code], ["P001", "P046", "P056"]);

  const prices = await getPrices([1, 46, 56]);
  check("price row count", prices.length, 9);
  for (const [shop, want] of Object.entries(expectedPrices)) {
    const p = (id: number) => prices.find((r) => r.shop === shop && r.productId === id)?.pricePaise;
    check(`${shop} atta/milk/onions`, [p(1), p(46), p(56)], want);
  }

  const fees = await getFees();
  for (const [shop, want] of Object.entries(expectedFees)) {
    const f = fees.find((r) => r.shop === shop);
    check(`${shop} fee/free-above`, [f?.deliveryFeePaise, f?.freeAbovePaise], want);
  }
  check("getFees(1) single shop", (await getFees(1)).map((f) => f.shop), ["Blinkit"]);

  const shops = await getShops();
  for (const [shop, eta] of Object.entries(expectedEta)) check(`${shop} ETA`, shops.find((s) => s.name === shop)?.etaMin, eta);

  check("offers", (await getOffers()).length, 0);

  console.log(`\nsource: ${catalogSource()}  →  ${ok ? "ALL PASS" : "SOMETHING IS WRONG"}`);
  process.exit(ok ? 0 : 1);
}

main();
