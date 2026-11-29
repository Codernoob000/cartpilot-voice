import type { MatchCandidate, MatchedItem, Product, SpokenItem } from "./types.ts";

const VERIFICATION_THRESHOLD = 0.85;
const AMBIGUITY_MARGIN = 0.08;

function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function singularise(word: string): string {
  if (word.endsWith("oes") && word.length > 4) return word.slice(0, -2);
  if (word.endsWith("ies") && word.length > 4) return word.slice(0, -3) + "y";
  if (word.endsWith("s") && word.length > 3 && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function scoreTerm(query: string, term: string, isPrimaryName: boolean): number {
  if (!query || !term) return 0;
  if (query === term) return isPrimaryName ? 1.0 : 0.96;

  const qSing = query.split(" ").map(singularise).join(" ");
  const tSing = term.split(" ").map(singularise).join(" ");
  if (qSing === tSing) return isPrimaryName ? 0.97 : 0.94;

  const qTokens = qSing.split(" ");
  const tTokens = tSing.split(" ");
  const overlap = qTokens.filter((t) => tTokens.includes(t)).length;

  // All query tokens appear in term (e.g. "rice" in "rice basmati")
  if (overlap === qTokens.length && tTokens.length > qTokens.length) {
    return 0.78;
  }

  // Token-level or full-string fuzzy similarity
  const fullSim = similarity(qSing, tSing);
  const bestTokenSim =
    qTokens.length === 1
      ? Math.max(...tTokens.map((t) => similarity(qSing, t)))
      : overlap / Math.max(qTokens.length, tTokens.length);

  return Math.max(fullSim * 0.9, bestTokenSim * 0.85);
}

function scoreProduct(queryNorm: string, product: Product): number {
  const primary = normalise(product.name);
  let best = scoreTerm(queryNorm, primary, true);
  for (const alias of product.aliases) {
    const aliasNorm = normalise(alias);
    if (!aliasNorm) continue;
    best = Math.max(best, scoreTerm(queryNorm, aliasNorm, false));
  }
  return Math.round(best * 1000) / 1000;
}

/**
 * Match parsed spoken items against the 300-item product catalog using name + aliases + fuzzy scoring.
 * Uncertain or ambiguous matches are flagged with `needsVerification: true` and top candidates.
 */
export function matchItems(items: SpokenItem[], products: Product[]): MatchedItem[] {
  return items.map((item) => {
    const q = normalise(item.name);
    const ranked: MatchCandidate[] = products
      .map((p) => ({
        productId: p.id,
        productCode: p.code,
        name: p.name,
        unit: p.unit,
        confidence: scoreProduct(q, p),
      }))
      .filter((c) => c.confidence > 0.3)
      .sort((a, b) => b.confidence - a.confidence || a.productId - b.productId)
      .slice(0, 3);

    const best = ranked[0] ?? {
      productId: 0,
      productCode: "",
      name: item.name,
      unit: item.unit ?? "unit",
      confidence: 0,
    };
    const second = ranked[1];
    const isAmbiguous =
      second !== undefined &&
      best.confidence < 0.95 &&
      best.confidence - second.confidence < AMBIGUITY_MARGIN;

    const needsVerification =
      item.needsQuantity ||
      best.productId === 0 ||
      best.confidence < VERIFICATION_THRESHOLD ||
      isAmbiguous;

    return {
      name: best.productId !== 0 ? best.name : item.name,
      quantity: item.quantity ?? 1,
      unit: item.unit ?? best.unit,
      productId: best.productId,
      productCode: best.productCode,
      confidence: best.confidence,
      needsVerification,
      candidates: ranked,
    };
  });
}
