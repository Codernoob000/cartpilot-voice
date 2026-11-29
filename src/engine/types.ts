// Shared types for the CartPilot Voice core engine.
// Aligned with src/lib/catalog.ts (backend) and implementation.md Section 6.

export interface Shop {
  id: number;
  name: string;
  slug: string;
  etaMin: number;
  platformRating: number;
}

export interface Product {
  id: number;
  code: string;
  name: string;
  unit: string;
  category: string;
  brand: string;
  aliases: string[];
}

export interface PriceRow {
  shop: string;
  productId: number;
  pricePaise: number;
  inStock: boolean;
}

export interface FeeRule {
  shop: string;
  deliveryFeePaise: number;
  freeAbovePaise: number;
}

export interface Offer {
  shop: string;
  description: string;
  discountType: "flat" | "percent";
  value: number;
}

export interface SpokenItem {
  name: string;
  quantity: number | null;
  unit: string | null;
  raw: string;
  needsQuantity: boolean;
}

export interface MatchCandidate {
  productId: number;
  productCode: string;
  name: string;
  unit: string;
  confidence: number;
}

export interface MatchedItem {
  name: string;
  quantity: number;
  unit: string;
  productId: number;
  productCode: string;
  confidence: number;
  needsVerification: boolean;
  candidates: MatchCandidate[];
}

export interface ProposalCard {
  shop: string;
  items: string[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  etaMin: number;
  reason: string;
  isComparison?: boolean;
}

export interface Proposal {
  totalPaise: number;
  savingPaise: number;
  singleShopTotalPaise: number;
  cheapestSingleShop: string;
  reason: string;
  cards: ProposalCard[];
  unavailableItems: string[];
}

export interface PreparedCart {
  items: string[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  etaMin: number;
}

export type PreparedCarts = Record<string, PreparedCart>;

export interface VerificationResult {
  changed: boolean;
  warnings: string[];
  proposal: Proposal;
}
