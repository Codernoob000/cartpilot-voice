export * from "./types.ts";
export { parseTranscript } from "./parse.ts";
export { matchItems } from "./match.ts";
export { optimiseCart, formatItemLabel } from "./optimise.ts";
export { verifyAndPropose, prepareCarts } from "./verify.ts";
export {
  buildTemplateReason,
  generateReason,
  createServerReasonFetcher,
} from "./reason.ts";
export type { ReasonFetcher, ReasonPayload } from "./reason.ts";

import { matchItems } from "./match.ts";
import { optimiseCart } from "./optimise.ts";
import { parseTranscript } from "./parse.ts";
import { generateReason } from "./reason.ts";
import type { ReasonFetcher } from "./reason.ts";
import type { FeeRule, MatchedItem, Offer, PriceRow, Product, Proposal, Shop, SpokenItem } from "./types.ts";

export interface EngineOutput {
  spoken: SpokenItem[];
  matched: MatchedItem[];
  needsVerification: boolean;
  proposal: Proposal;
}

/**
 * Convenience end-to-end helper for the frontend: parse -> match -> optimise -> grounded reason.
 */
export async function runEngine(
  transcript: string,
  catalog: {
    products: Product[];
    prices: PriceRow[];
    fees: FeeRule[];
    shops: Shop[];
    offers?: Offer[];
  },
  fetchReason?: ReasonFetcher,
): Promise<EngineOutput> {
  const spoken = parseTranscript(transcript);
  const matched = matchItems(spoken, catalog.products);
  const needsVerification = matched.some((m) => m.needsVerification);
  const proposal = optimiseCart(
    matched,
    catalog.prices,
    catalog.fees,
    catalog.shops,
    catalog.offers ?? [],
  );
  proposal.reason = await generateReason(
    proposal,
    matched,
    catalog.prices,
    catalog.fees,
    fetchReason,
  );
  return { spoken, matched, needsVerification, proposal };
}
