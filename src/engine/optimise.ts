import type {
  FeeRule,
  MatchedItem,
  Offer,
  PriceRow,
  Proposal,
  ProposalCard,
  Shop,
} from "./types.ts";

const EXACT_SEARCH_LIMIT = 10;

interface ShopAssignment {
  itemsByShop: Map<string, MatchedItem[]>;
  subtotals: Map<string, number>;
  fees: Map<string, number>;
  discounts: Map<string, number>;
  totalPaise: number;
}

function formatUnitLabel(unit: string): string {
  if (unit === "litre") return "L";
  if (unit === "kg") return "kg";
  return ` ${unit}`;
}

export function formatItemLabel(item: MatchedItem): string {
  const suffix = formatUnitLabel(item.unit);
  return suffix.startsWith(" ")
    ? `${item.name} ${item.quantity}${suffix}`
    : `${item.name} ${item.quantity}${suffix}`;
}

function computeFee(subtotalPaise: number, rule: FeeRule | undefined): number {
  if (subtotalPaise <= 0 || !rule) return 0;
  return subtotalPaise >= rule.freeAbovePaise ? 0 : rule.deliveryFeePaise;
}

function computeOfferDiscount(subtotalPaise: number, shopOffers: Offer[]): number {
  if (subtotalPaise <= 0 || shopOffers.length === 0) return 0;
  let best = 0;
  for (const offer of shopOffers) {
    const discount =
      offer.discountType === "flat"
        ? offer.value
        : Math.round((subtotalPaise * offer.value) / 100);
    if (discount > best) best = discount;
  }
  return Math.min(best, subtotalPaise);
}

function evaluateAssignment(
  assignment: string[],
  items: MatchedItem[],
  priceLookup: Map<string, number>,
  feeByShop: Map<string, FeeRule>,
  offersByShop: Map<string, Offer[]>,
): ShopAssignment {
  const itemsByShop = new Map<string, MatchedItem[]>();
  const subtotals = new Map<string, number>();

  for (let i = 0; i < items.length; i++) {
    const shop = assignment[i];
    const item = items[i];
    const unitPrice = priceLookup.get(`${shop}::${item.productId}`)!;
    const lineTotal = Math.round(unitPrice * item.quantity);

    const list = itemsByShop.get(shop) ?? [];
    list.push(item);
    itemsByShop.set(shop, list);
    subtotals.set(shop, (subtotals.get(shop) ?? 0) + lineTotal);
  }

  const fees = new Map<string, number>();
  const discounts = new Map<string, number>();
  let totalPaise = 0;

  for (const [shop, subtotal] of subtotals.entries()) {
    const fee = computeFee(subtotal, feeByShop.get(shop));
    const discount = computeOfferDiscount(subtotal, offersByShop.get(shop) ?? []);
    fees.set(shop, fee);
    discounts.set(shop, discount);
    totalPaise += subtotal + fee - discount;
  }

  return { itemsByShop, subtotals, fees, discounts, totalPaise };
}

function findBestSplit(
  items: MatchedItem[],
  shopNames: string[],
  priceLookup: Map<string, number>,
  feeByShop: Map<string, FeeRule>,
  offersByShop: Map<string, Offer[]>,
): ShopAssignment | null {
  if (items.length === 0) return null;

  const optionsPerItem = items.map((item) =>
    shopNames.filter((s) => priceLookup.has(`${s}::${item.productId}`)),
  );
  if (optionsPerItem.some((opts) => opts.length === 0)) return null;

  let best: ShopAssignment | null = null;

  if (items.length <= EXACT_SEARCH_LIMIT) {
    const current = new Array<string>(items.length);
    const dfs = (idx: number) => {
      if (idx === items.length) {
        const candidate = evaluateAssignment(current, items, priceLookup, feeByShop, offersByShop);
        if (
          best === null ||
          candidate.totalPaise < best.totalPaise ||
          (candidate.totalPaise === best.totalPaise &&
            candidate.itemsByShop.size < best.itemsByShop.size)
        ) {
          best = candidate;
        }
        return;
      }
      for (const shop of optionsPerItem[idx]) {
        current[idx] = shop;
        dfs(idx + 1);
      }
    };
    dfs(0);
    return best;
  }

  // Greedy + 1-item local consolidation for large baskets (> 10 items)
  const current = optionsPerItem.map((opts, i) => {
    let cheapestShop = opts[0];
    let cheapestPrice = priceLookup.get(`${cheapestShop}::${items[i].productId}`)!;
    for (const s of opts.slice(1)) {
      const p = priceLookup.get(`${s}::${items[i].productId}`)!;
      if (p < cheapestPrice) {
        cheapestPrice = p;
        cheapestShop = s;
      }
    }
    return cheapestShop;
  });

  best = evaluateAssignment(current, items, priceLookup, feeByShop, offersByShop);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < items.length; i++) {
      const original = current[i];
      for (const alt of optionsPerItem[i]) {
        if (alt === original) continue;
        current[i] = alt;
        const candidate = evaluateAssignment(current, items, priceLookup, feeByShop, offersByShop);
        if (candidate.totalPaise < best.totalPaise) {
          best = candidate;
          improved = true;
        } else {
          current[i] = original;
        }
      }
    }
  }
  return best;
}

function buildSplitCardReason(shop: string, shopItems: MatchedItem[], isSingleShop: boolean, fee: number): string {
  const names = shopItems.map((i) => i.name);
  const joined =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  const cap = joined.charAt(0).toUpperCase() + joined.slice(1);
  if (isSingleShop) {
    return fee > 0
      ? `Best landed price on ${shop} (includes ₹${Math.round(fee / 100)} delivery).`
      : `Best price for all items together on ${shop}.`;
  }
  return shopItems.length > 1
    ? `${cap} are cheapest together on ${shop}.`
    : `${cap} is cheaper on ${shop}.`;
}

/**
 * Compute the cheapest landed-cost split across shops (items + per-card delivery fees - offers).
 * All monetary values are integer paise.
 */
export function optimiseCart(
  items: MatchedItem[],
  prices: PriceRow[],
  fees: FeeRule[],
  shops: Shop[],
  offers: Offer[] = [],
): Proposal {
  const priceLookup = new Map<string, number>();
  for (const row of prices) {
    if (row.inStock) {
      priceLookup.set(`${row.shop}::${row.productId}`, row.pricePaise);
    }
  }

  const feeByShop = new Map(fees.map((f) => [f.shop, f]));
  const etaByShop = new Map(shops.map((s) => [s.name, s.etaMin]));
  const offersByShop = new Map<string, Offer[]>();
  for (const o of offers) {
    const list = offersByShop.get(o.shop) ?? [];
    list.push(o);
    offersByShop.set(o.shop, list);
  }

  const availableItems: MatchedItem[] = [];
  const unavailableItems: string[] = [];
  const shopNames = shops.map((s) => s.name);

  for (const item of items) {
    const hasStock =
      item.productId > 0 && shopNames.some((s) => priceLookup.has(`${s}::${item.productId}`));
    if (hasStock) availableItems.push(item);
    else unavailableItems.push(item.name);
  }

  if (availableItems.length === 0) {
    return {
      totalPaise: 0,
      savingPaise: 0,
      singleShopTotalPaise: 0,
      cheapestSingleShop: "",
      reason: "No in-stock items were found to optimise.",
      cards: [],
      unavailableItems,
    };
  }

  // Find cheapest single shop that stocks all available items
  let bestSingleShop = "";
  let bestSingleResult: ShopAssignment | null = null;
  for (const shop of shopNames) {
    if (availableItems.every((it) => priceLookup.has(`${shop}::${it.productId}`))) {
      const res = evaluateAssignment(
        availableItems.map(() => shop),
        availableItems,
        priceLookup,
        feeByShop,
        offersByShop,
      );
      if (bestSingleResult === null || res.totalPaise < bestSingleResult.totalPaise) {
        bestSingleResult = res;
        bestSingleShop = shop;
      }
    }
  }

  const bestSplit = findBestSplit(availableItems, shopNames, priceLookup, feeByShop, offersByShop);
  if (!bestSplit) {
    return {
      totalPaise: 0,
      savingPaise: 0,
      singleShopTotalPaise: 0,
      cheapestSingleShop: "",
      reason: "Could not compute a valid cart assignment.",
      cards: [],
      unavailableItems,
    };
  }

  const singleShopTotalPaise = bestSingleResult?.totalPaise ?? bestSplit.totalPaise;
  const savingPaise = Math.max(0, singleShopTotalPaise - bestSplit.totalPaise);
  const isSplit = bestSplit.itemsByShop.size > 1;

  const cards: ProposalCard[] = [];
  for (const [shop, shopItems] of bestSplit.itemsByShop.entries()) {
    const subtotalPaise = bestSplit.subtotals.get(shop) ?? 0;
    const deliveryFeePaise = bestSplit.fees.get(shop) ?? 0;
    cards.push({
      shop,
      items: shopItems.map(formatItemLabel),
      subtotalPaise,
      deliveryFeePaise,
      etaMin: etaByShop.get(shop) ?? 20,
      reason: buildSplitCardReason(shop, shopItems, !isSplit, deliveryFeePaise),
    });
  }

  // Include cheapest single-shop proof card when splitting saves money
  if (isSplit && savingPaise > 0 && bestSingleResult && bestSingleShop) {
    const savingRupees = Math.round(savingPaise / 100);
    cards.push({
      shop: bestSingleShop,
      items: availableItems.map(formatItemLabel),
      subtotalPaise: bestSingleResult.subtotals.get(bestSingleShop) ?? 0,
      deliveryFeePaise: bestSingleResult.fees.get(bestSingleShop) ?? 0,
      etaMin: etaByShop.get(bestSingleShop) ?? 20,
      reason: `Full list on one shop, but ₹${savingRupees} more than the split.`,
      isComparison: true,
    });
  }

  const savingRupees = Math.round(savingPaise / 100);
  const reason =
    savingPaise > 0
      ? `You save ₹${savingRupees} by splitting across ${[...bestSplit.itemsByShop.keys()].join(" and ")}.`
      : `Best landed price is ₹${Math.round(bestSplit.totalPaise / 100)} on ${[...bestSplit.itemsByShop.keys()][0]}.`;

  return {
    totalPaise: bestSplit.totalPaise,
    savingPaise,
    singleShopTotalPaise,
    cheapestSingleShop: bestSingleShop,
    reason,
    cards,
    unavailableItems,
  };
}
