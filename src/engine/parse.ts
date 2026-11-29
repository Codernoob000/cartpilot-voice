import type { SpokenItem } from "./types.ts";

const WORD_NUMBERS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  ek: 1,
  oka: 1,
  okati: 1,
  two: 2,
  do: 2,
  rendu: 2,
  three: 3,
  teen: 3,
  moodu: 3,
  four: 4,
  char: 4,
  chaar: 4,
  nalugu: 4,
  five: 5,
  paanch: 5,
  panch: 5,
  aidu: 5,
  six: 6,
  cheh: 6,
  aaru: 6,
  seven: 7,
  saat: 7,
  edu: 7,
  eight: 8,
  aath: 8,
  enimidi: 8,
  nine: 9,
  nau: 9,
  tommidi: 9,
  ten: 10,
  das: 10,
  padi: 10,
  half: 0.5,
  aadha: 0.5,
  adha: 0.5,
  ara: 0.5,
  quarter: 0.25,
  paav: 0.25,
};

interface UnitRule {
  unit: string;
  factor: number;
}

const UNIT_MAP: Record<string, UnitRule> = {
  kg: { unit: "kg", factor: 1 },
  kgs: { unit: "kg", factor: 1 },
  kilo: { unit: "kg", factor: 1 },
  kilos: { unit: "kg", factor: 1 },
  kilogram: { unit: "kg", factor: 1 },
  kilograms: { unit: "kg", factor: 1 },
  g: { unit: "kg", factor: 0.001 },
  gm: { unit: "kg", factor: 0.001 },
  gms: { unit: "kg", factor: 0.001 },
  gram: { unit: "kg", factor: 0.001 },
  grams: { unit: "kg", factor: 0.001 },
  l: { unit: "litre", factor: 1 },
  lt: { unit: "litre", factor: 1 },
  ltr: { unit: "litre", factor: 1 },
  ltrs: { unit: "litre", factor: 1 },
  litre: { unit: "litre", factor: 1 },
  litres: { unit: "litre", factor: 1 },
  liter: { unit: "litre", factor: 1 },
  liters: { unit: "litre", factor: 1 },
  ml: { unit: "litre", factor: 0.001 },
  pack: { unit: "pack", factor: 1 },
  packs: { unit: "pack", factor: 1 },
  pkt: { unit: "pack", factor: 1 },
  pkts: { unit: "pack", factor: 1 },
  packet: { unit: "pack", factor: 1 },
  packets: { unit: "pack", factor: 1 },
  pouch: { unit: "pack", factor: 1 },
  bottle: { unit: "pack", factor: 1 },
  bottles: { unit: "pack", factor: 1 },
  box: { unit: "pack", factor: 1 },
  boxes: { unit: "pack", factor: 1 },
  bag: { unit: "pack", factor: 1 },
  bags: { unit: "pack", factor: 1 },
  piece: { unit: "piece", factor: 1 },
  pieces: { unit: "piece", factor: 1 },
  pc: { unit: "piece", factor: 1 },
  pcs: { unit: "piece", factor: 1 },
  unit: { unit: "piece", factor: 1 },
  units: { unit: "piece", factor: 1 },
  dozen: { unit: "dozen", factor: 1 },
  dozens: { unit: "dozen", factor: 1 },
  dz: { unit: "dozen", factor: 1 },
};

const LEADING_FILLER = /^(?:please|get me|i need|need|buy|add|give me|mujhe|chahiye|kavali|and|aur)\s+/i;
const TRAILING_FILLER = /\s+(?:please|chahiye|kavali)[.!?]*$/i;

function parseNumberToken(token: string): number | null {
  const clean = token.toLowerCase().trim();
  if (/^\d+(?:\.\d+)?$/.test(clean)) return Number(clean);
  if (clean in WORD_NUMBERS) return WORD_NUMBERS[clean];
  return null;
}

function splitSegments(transcript: string): string[] {
  // Split on commas, newlines, semicolons, or "and"/"aur" when followed by a quantity or item.
  return transcript
    .replace(/\r?\n/g, ",")
    .replace(/\s+(?:and|aur)\s+(?=\d|[a-z])/gi, ",")
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parse a spoken or typed grocery transcript into structured SpokenItem entries.
 * Never guesses a missing quantity: marks `needsQuantity: true` with `quantity: null`.
 */
export function parseTranscript(transcript: string): SpokenItem[] {
  if (!transcript || !transcript.trim()) return [];

  const results: SpokenItem[] = [];
  for (const raw of splitSegments(transcript)) {
    let cleaned = raw.trim();
    while (LEADING_FILLER.test(cleaned)) {
      cleaned = cleaned.replace(LEADING_FILLER, "").trim();
    }
    cleaned = cleaned.replace(TRAILING_FILLER, "").trim();
    if (!cleaned) continue;

    // Separate attached units like "2kg" or "500g" or "1L".
    const spaced = cleaned.replace(/(\d+(?:\.\d+)?)\s*([a-zA-Z]+)/g, "$1 $2");
    const tokens = spaced.split(/\s+/).filter(Boolean);

    let quantity: number | null = null;
    let unit: string | null = null;
    let idx = 0;

    // Check leading quantity token(s), e.g. "2", "two", "one and half"
    if (tokens.length > 0) {
      const firstNum = parseNumberToken(tokens[0]);
      if (firstNum !== null) {
        quantity = firstNum;
        idx = 1;
      }
    }

    // Check unit token right after quantity (or at start if quantity was attached)
    if (idx < tokens.length) {
      const maybeUnit = tokens[idx].toLowerCase().replace(/\.$/, "");
      if (maybeUnit in UNIT_MAP) {
        const rule = UNIT_MAP[maybeUnit];
        unit = rule.unit;
        if (quantity !== null) {
          quantity = Math.round(quantity * rule.factor * 1000) / 1000;
        }
        idx += 1;
      }
    }

    // Drop connector "of" after unit (e.g. "2 kilos of atta")
    if (idx < tokens.length && tokens[idx].toLowerCase() === "of") {
      idx += 1;
    }

    const name = tokens.slice(idx).join(" ").trim();
    if (!name) continue;

    results.push({
      name,
      quantity,
      unit,
      raw,
      needsQuantity: quantity === null,
    });
  }

  return results;
}
