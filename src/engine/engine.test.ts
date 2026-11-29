import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildTemplateReason,
  generateReason,
  matchItems,
  optimiseCart,
  parseTranscript,
  prepareCarts,
  runEngine,
  verifyAndPropose,
} from "./index.ts";
import type { FeeRule, Offer, PriceRow, Product, Shop } from "./types.ts";

// ---------- CSV loader for the 3 real 300-item per-shop datasets ----------

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function loadDataset(filePath: string): Record<string, string>[] {
  const raw = readFileSync(filePath, "utf8").trim();
  const lines = raw.split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });
    return row;
  });
}

const here = path.dirname(fileURLToPath(import.meta.url));
const datasetDir = path.resolve(here, "../../supabase/seed");

const blinkitRows = loadDataset(path.join(datasetDir, "blinkit_dataset.csv"));
const instamartRows = loadDataset(path.join(datasetDir, "instamart_dataset.csv"));
const zeptoRows = loadDataset(path.join(datasetDir, "zepto_dataset.csv"));

const shops: Shop[] = [
  { id: 1, name: "Blinkit", slug: "blinkit", etaMin: 18, platformRating: 4.3 },
  { id: 2, name: "Swiggy Instamart", slug: "instamart", etaMin: 22, platformRating: 4.2 },
  { id: 3, name: "Zepto", slug: "zepto", etaMin: 15, platformRating: 4.4 },
];

const fees: FeeRule[] = [
  { shop: "Blinkit", deliveryFeePaise: 2500, freeAbovePaise: 15000 },
  { shop: "Swiggy Instamart", deliveryFeePaise: 2000, freeAbovePaise: 15000 },
  { shop: "Zepto", deliveryFeePaise: 3000, freeAbovePaise: 15000 },
];

const products: Product[] = blinkitRows.map((r, idx) => ({
  id: idx + 1,
  code: r.product_id,
  name: r.item.toLowerCase(),
  unit: r.unit,
  category: r.category,
  brand: r.brand,
  aliases: r.aliases ? r.aliases.split("|").map((a) => a.trim()).filter(Boolean) : [],
}));

const productIdByCode = new Map(products.map((p) => [p.code, p.id]));

function toPriceRows(rows: Record<string, string>[], shopName: string): PriceRow[] {
  return rows.map((r) => ({
    shop: shopName,
    productId: productIdByCode.get(r.product_id)!,
    pricePaise: Math.round(Number(r.price_inr) * 100),
    inStock: r.in_stock.toLowerCase() === "yes",
  }));
}

const prices: PriceRow[] = [
  ...toPriceRows(blinkitRows, "Blinkit"),
  ...toPriceRows(instamartRows, "Swiggy Instamart"),
  ...toPriceRows(zeptoRows, "Zepto"),
];

// ---------- Tests ----------

test("dataset sanity: 300 products and 900 prices loaded", () => {
  assert.equal(products.length, 300);
  assert.equal(prices.length, 900);
});

test("worked example: 2 kilos atta, 1 litre milk, 1 kilo onions -> ₹412, save ₹18", async () => {
  const out = await runEngine("2 kilos atta, 1 litre milk, 1 kilo onions", {
    products,
    prices,
    fees,
    shops,
  });

  assert.equal(out.needsVerification, false);
  assert.deepEqual(
    out.matched.map((m) => m.productCode),
    ["P001", "P046", "P056"],
  );

  assert.equal(out.proposal.totalPaise, 41200);
  assert.equal(out.proposal.savingPaise, 1800);
  assert.equal(out.proposal.cheapestSingleShop, "Zepto");
  assert.equal(out.proposal.singleShopTotalPaise, 43000);

  const blinkitCard = out.proposal.cards.find((c) => c.shop === "Blinkit");
  const instamartCard = out.proposal.cards.find((c) => c.shop === "Swiggy Instamart");
  const zeptoCard = out.proposal.cards.find((c) => c.shop === "Zepto");

  assert.ok(blinkitCard);
  assert.equal(blinkitCard.subtotalPaise, 24000);
  assert.equal(blinkitCard.deliveryFeePaise, 0);
  assert.equal(blinkitCard.etaMin, 18);
  assert.deepEqual(blinkitCard.items, ["atta 2kg", "onions 1kg"]);

  assert.ok(instamartCard);
  assert.equal(instamartCard.subtotalPaise, 17200);
  assert.equal(instamartCard.deliveryFeePaise, 0);
  assert.equal(instamartCard.etaMin, 22);
  assert.deepEqual(instamartCard.items, ["milk 1L"]);

  assert.ok(zeptoCard);
  assert.equal(zeptoCard.isComparison, true);
  assert.equal(zeptoCard.subtotalPaise, 43000);
  assert.equal(zeptoCard.deliveryFeePaise, 0);
  assert.equal(zeptoCard.etaMin, 15);
  assert.match(out.proposal.reason, /18/);
});

test("mixed Hindi/Telugu/English aliases match P001/P046/P056 and yield ₹412", async () => {
  const hindi = await runEngine("2 kilo atta, 1 litre doodh, 1 kilo pyaaz", {
    products,
    prices,
    fees,
    shops,
  });
  assert.deepEqual(hindi.matched.map((m) => m.productCode), ["P001", "P046", "P056"]);
  assert.equal(hindi.proposal.totalPaise, 41200);
  assert.equal(hindi.proposal.savingPaise, 1800);

  const telugu = await runEngine("2 kg godhuma pindi, 1 litre paalu, 1 kg ullipayalu", {
    products,
    prices,
    fees,
    shops,
  });
  assert.deepEqual(telugu.matched.map((m) => m.productCode), ["P001", "P046", "P056"]);
  assert.equal(telugu.proposal.totalPaise, 41200);
});

test("parse flags missing quantity without guessing", () => {
  const spoken = parseTranscript("atta, 1 litre milk");
  assert.equal(spoken.length, 2);
  assert.equal(spoken[0].name, "atta");
  assert.equal(spoken[0].quantity, null);
  assert.equal(spoken[0].needsQuantity, true);
  assert.equal(spoken[1].quantity, 1);
  assert.equal(spoken[1].needsQuantity, false);

  const matched = matchItems(spoken, products);
  assert.equal(matched[0].needsVerification, true);
});

test("misheard item and ambiguous item are flagged for verification", () => {
  const spoken = parseTranscript("1 kg onoin, 1 kg rice");
  const matched = matchItems(spoken, products);

  assert.equal(matched[0].productCode, "P056"); // onions via fuzzy match
  assert.equal(matched[0].needsVerification, true);

  assert.equal(matched[1].needsVerification, true);
  assert.ok(matched[1].candidates.length >= 2);
});

test("fee test: 1 pack curry leaves on Blinkit -> ₹12 + ₹25 delivery = ₹37", () => {
  const spoken = parseTranscript("1 pack curry leaves");
  const matched = matchItems(spoken, products);
  assert.equal(matched[0].productCode, "P071");

  const blinkitOnlyPrices = prices.filter((p) => p.shop === "Blinkit");
  const proposal = optimiseCart(matched, blinkitOnlyPrices, fees, [shops[0]]);

  assert.equal(proposal.totalPaise, 3700);
  assert.equal(proposal.savingPaise, 0);
  assert.equal(proposal.cards[0].subtotalPaise, 1200);
  assert.equal(proposal.cards[0].deliveryFeePaise, 2500);
});

test("fee test: split never beats single shop if two delivery fees make split costlier", () => {
  const spoken = parseTranscript("1 pack curry leaves, 1 kg cabbage");
  const matched = matchItems(spoken, products);
  const proposal = optimiseCart(matched, prices, fees, shops);

  // Landed total must equal sum of card subtotals + delivery fees
  const activeCards = proposal.cards.filter((c) => !c.isComparison);
  const summed = activeCards.reduce((s, c) => s + c.subtotalPaise + c.deliveryFeePaise, 0);
  assert.equal(summed, proposal.totalPaise);
  assert.ok(proposal.totalPaise <= proposal.singleShopTotalPaise);
});

test("edge case: out-of-stock item on cheapest shop re-routes cleanly", () => {
  const spoken = parseTranscript("2 kilos atta, 1 litre milk, 1 kilo onions");
  const matched = matchItems(spoken, products);

  // Fake out-of-stock for milk (P046) on Swiggy Instamart
  const oosPrices = prices.map((p) =>
    p.shop === "Swiggy Instamart" && p.productId === 46 ? { ...p, inStock: false } : p,
  );

  const proposal = optimiseCart(matched, oosPrices, fees, shops);
  const instamartCard = proposal.cards.find((c) => c.shop === "Swiggy Instamart" && !c.isComparison);
  assert.equal(instamartCard, undefined);
  assert.equal(proposal.unavailableItems.length, 0);
  // Blinkit atta (150) + onions (90) = 240; Zepto milk (175) = 175 -> 415 vs Zepto all 430 -> save 15
  assert.equal(proposal.totalPaise, 41500);
  assert.equal(proposal.savingPaise, 1500);
});

test("edge case: price moved mid-check triggers verifyAndPropose warning", () => {
  const spoken = parseTranscript("2 kilos atta, 1 litre milk, 1 kilo onions");
  const matched = matchItems(spoken, products);
  const initial = optimiseCart(matched, prices, fees, shops);

  // Simulate milk price jumping on Instamart from 17200 to 19000 paise
  const movedPrices = prices.map((p) =>
    p.shop === "Swiggy Instamart" && p.productId === 46 ? { ...p, pricePaise: 19000 } : p,
  );

  const check = verifyAndPropose(initial, matched, movedPrices, fees, shops);
  assert.equal(check.changed, true);
  assert.ok(check.warnings.length >= 1);
  assert.equal(check.proposal.totalPaise, 41500);
});

test("edge case: fake offer reduces landed cost", () => {
  const spoken = parseTranscript("2 kilos atta, 1 litre milk, 1 kilo onions");
  const matched = matchItems(spoken, products);
  const fakeOffers: Offer[] = [
    { shop: "Zepto", description: "₹50 off", discountType: "flat", value: 5000 },
  ];

  const proposal = optimiseCart(matched, prices, fees, shops, fakeOffers);
  // Split: Blinkit atta+onions (24000) + Zepto milk (17500 - 5000 offer = 12500) = 36500 (beats Zepto-only 38000!)
  assert.equal(proposal.totalPaise, 36500);
});

test("reason validation + template fallback + prepareCarts", async () => {
  const spoken = parseTranscript("2 kilos atta, 1 litre milk, 1 kilo onions");
  const matched = matchItems(spoken, products);
  const proposal = optimiseCart(matched, prices, fees, shops);

  // Invalid LLM reply (does not contain "18") falls back to template
  const badLlmReason = await generateReason(
    proposal,
    matched,
    prices,
    fees,
    async () => "You save money by splitting!",
  );
  assert.equal(badLlmReason, buildTemplateReason(proposal));
  assert.match(badLlmReason, /18/);

  // Valid LLM reply containing "18" is accepted
  const goodLlmReason = await generateReason(
    proposal,
    matched,
    prices,
    fees,
    async () => "You save ₹18 by getting milk on Instamart and atta with onions on Blinkit.",
  );
  assert.match(goodLlmReason, /18/);

  // PreparedCarts excludes comparison card
  const carts = prepareCarts(proposal);
  assert.deepEqual(Object.keys(carts).sort(), ["Blinkit", "Swiggy Instamart"]);
  assert.equal(carts["Blinkit"].subtotalPaise, 24000);
  assert.equal(carts["Swiggy Instamart"].subtotalPaise, 17200);
});
