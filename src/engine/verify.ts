import { optimiseCart } from "./optimise.ts";
import type {
  FeeRule,
  MatchedItem,
  Offer,
  PreparedCarts,
  PriceRow,
  Proposal,
  Shop,
  VerificationResult,
} from "./types.ts";

/**
 * Re-check fresh prices, stock, and fees before presenting the proposal.
 * If anything changed, re-plans and returns plain-English warnings.
 */
export function verifyAndPropose(
  initialProposal: Proposal,
  items: MatchedItem[],
  freshPrices: PriceRow[],
  freshFees: FeeRule[],
  shops: Shop[],
  offers: Offer[] = [],
): VerificationResult {
  const updated = optimiseCart(items, freshPrices, freshFees, shops, offers);
  const warnings: string[] = [];

  if (updated.unavailableItems.length > initialProposal.unavailableItems.length) {
    const newlyOut = updated.unavailableItems.filter(
      (name) => !initialProposal.unavailableItems.includes(name),
    );
    if (newlyOut.length > 0) {
      warnings.push(`${newlyOut.join(", ")} went out of stock — re-planned your cart.`);
    }
  }

  if (updated.totalPaise !== initialProposal.totalPaise) {
    const oldRupees = Math.round(initialProposal.totalPaise / 100);
    const newRupees = Math.round(updated.totalPaise / 100);
    warnings.push(`Prices or fees updated: total moved from ₹${oldRupees} to ₹${newRupees}.`);
  }

  const initialFeeSum = initialProposal.cards
    .filter((c) => !c.isComparison)
    .reduce((acc, c) => acc + c.deliveryFeePaise, 0);
  const updatedFeeSum = updated.cards
    .filter((c) => !c.isComparison)
    .reduce((acc, c) => acc + c.deliveryFeePaise, 0);

  if (updatedFeeSum > initialFeeSum && updated.totalPaise === initialProposal.totalPaise) {
    warnings.push("Delivery fee changed on one or more shops — cart re-checked.");
  }

  return {
    changed: warnings.length > 0,
    warnings,
    proposal: updated,
  };
}

/**
 * Build prepared carts grouped by shop after user slide-to-confirm approval.
 * Excludes comparison-only cards. No payment logic.
 */
export function prepareCarts(proposal: Proposal): PreparedCarts {
  const carts: PreparedCarts = {};
  for (const card of proposal.cards) {
    if (card.isComparison) continue;
    carts[card.shop] = {
      items: [...card.items],
      subtotalPaise: card.subtotalPaise,
      deliveryFeePaise: card.deliveryFeePaise,
      etaMin: card.etaMin,
    };
  }
  return carts;
}
