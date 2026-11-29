import type { FeeRule, MatchedItem, PriceRow, Proposal } from "./types.ts";

export interface ReasonPayload {
  items: MatchedItem[];
  prices: PriceRow[];
  fees: FeeRule[];
  totalPaise: number;
  savingPaise: number;
  cards: Proposal["cards"];
}

export type ReasonFetcher = (payload: ReasonPayload) => Promise<string | null>;

/**
 * Deterministic fallback reason when Gemini API key is missing or returns an invalid reply.
 */
export function buildTemplateReason(proposal: Proposal): string {
  const activeCards = proposal.cards.filter((c) => !c.isComparison);
  if (activeCards.length === 0) return proposal.reason;

  if (proposal.savingPaise <= 0) {
    const only = activeCards[0];
    const totalRupees = Math.round(proposal.totalPaise / 100);
    return only.deliveryFeePaise > 0
      ? `Best landed price is ₹${totalRupees} on ${only.shop} (includes ₹${Math.round(only.deliveryFeePaise / 100)} delivery).`
      : `Best price is ₹${totalRupees} on ${only.shop} with free delivery.`;
  }

  const savingRupees = Math.round(proposal.savingPaise / 100);
  const parts = activeCards.map((c) => {
    const cleanNames = c.items.map((label) => label.replace(/\s+\d+(?:\.\d+)?\s*(?:kg|L|pack|piece|dozen|unit)$/i, ""));
    const list =
      cleanNames.length === 1
        ? cleanNames[0]
        : `${cleanNames.slice(0, -1).join(", ")} and ${cleanNames[cleanNames.length - 1]}`;
    return `${list} ${cleanNames.length > 1 ? "are" : "is"} cheaper on ${c.shop}`;
  });

  return `You save ₹${savingRupees} because ${parts.join(" and ")}.`;
}

/**
 * Request a grounded 1-sentence reason from the voice server's `/api/reason` proxy.
 * Falls back to `buildTemplateReason` if the proxy is unavailable, unconfigured,
 * or omits the computed saving figure.
 */
export async function generateReason(
  proposal: Proposal,
  items: MatchedItem[],
  prices: PriceRow[],
  fees: FeeRule[],
  fetchReason?: ReasonFetcher,
): Promise<string> {
  const fallback = buildTemplateReason(proposal);
  if (proposal.cards.length === 0 || proposal.savingPaise <= 0 || !fetchReason) {
    return fallback;
  }

  try {
    const reply = await fetchReason({
      items,
      prices,
      fees,
      totalPaise: proposal.totalPaise,
      savingPaise: proposal.savingPaise,
      cards: proposal.cards,
    });

    const savingRupees = String(Math.round(proposal.savingPaise / 100));
    if (reply && reply.trim() && reply.includes(savingRupees)) {
      return reply.trim();
    }
  } catch {
    // Fall back silently to deterministic template
  }

  return fallback;
}

/**
 * Convenience fetcher for browser/frontend callers hitting the voice server.
 */
export function createServerReasonFetcher(endpoint = "/api/reason"): ReasonFetcher {
  return async (payload) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { reason?: string | null };
    return data.reason ?? null;
  };
}
