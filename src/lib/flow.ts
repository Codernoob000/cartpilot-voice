// Glue between the screens, the engine (src/engine) and the data layer (src/lib/catalog.ts).
// Screens call these four steps: transcribe -> analyse -> price (+ double-check) -> speak.
// Every step degrades: no voice key -> browser speech / typing; no Supabase -> bundled CSV copy;
// no Gemini key -> the engine's template reason.

import {
  matchItems,
  optimiseCart,
  parseTranscript,
  generateReason,
  verifyAndPropose,
} from "../engine/index.ts";
import type { MatchedItem, Proposal, ReasonFetcher, Shop } from "../engine/index.ts";
import { getFees, getOffers, getPrices, getProducts, getShops } from "./catalog.ts";

const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
// VITE_VOICE_URL set (Docker / local) -> that voice server. Not set: on localhost use the
// local server, anywhere else (Vercel) use the same site's /api functions.
const onLocalhost = typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const VOICE_URL = (viteEnv?.VITE_VOICE_URL || (onLocalhost ? "http://localhost:8787" : "")).replace(/\/$/, "");

export const rupees = (paise: number) => `₹${Math.round(paise / 100)}`;

// ---------- voice server ----------

export interface VoiceStatus { gnani: boolean; timbre: boolean; gemini: boolean }

export async function voiceStatus(): Promise<VoiceStatus> {
  try {
    const r = await fetch(`${VOICE_URL}/api/voice/status`, { signal: AbortSignal.timeout(2500) });
    if (r.ok) return (await r.json()) as VoiceStatus;
  } catch { /* server not running */ }
  return { gnani: false, timbre: false, gemini: false };
}

/** Browser recording (webm/ogg/mp4) -> 16 kHz mono 16-bit WAV, so no server needs ffmpeg. */
async function toWav16k(audio: Blob): Promise<Blob> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    const decoded = await ctx.decodeAudioData(await audio.arrayBuffer());
    const rate = 16000;
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start();
    const pcm = (await offline.startRendering()).getChannelData(0);
    const buf = new ArrayBuffer(44 + pcm.length * 2);
    const v = new DataView(buf);
    const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    str(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); str(8, "WAVE");
    str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, "data"); v.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) {
      const x = Math.max(-1, Math.min(1, pcm[i]));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: "audio/wav" });
  } finally {
    void ctx.close();
  }
}

/** Recorded audio -> text via Gnani Prisma. Throws with a readable message on failure. */
export async function transcribe(recording: Blob): Promise<string> {
  // Convert in the browser; if that fails, send the original (the Docker server can convert it).
  const audio = await toWav16k(recording).catch(() => recording);
  const r = await fetch(`${VOICE_URL}/api/stt`, {
    method: "POST",
    headers: { "Content-Type": audio.type || "application/octet-stream" },
    body: audio,
    signal: AbortSignal.timeout(25000),
  });
  const data = (await r.json().catch(() => ({}))) as { transcript?: string; error?: string };
  if (!r.ok) throw new Error(data.error || `speech service HTTP ${r.status}`);
  return (data.transcript ?? "").trim();
}

/** Read a sentence aloud: Timbre if the key is set, else the browser voice, else silent. */
export async function speak(text: string): Promise<void> {
  try {
    const r = await fetch(`${VOICE_URL}/api/tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(20000),
    });
    if (r.ok) {
      const url = URL.createObjectURL(await r.blob());
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
      return;
    }
  } catch { /* fall through to the browser voice */ }
  if ("speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    window.speechSynthesis.speak(u);
  }
}

const serverReason: ReasonFetcher = async (payload) => {
  try {
    const r = await fetch(`${VOICE_URL}/api/reason`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(13000),
    });
    if (!r.ok) return null;
    return ((await r.json()) as { reason?: string | null }).reason ?? null;
  } catch {
    return null;
  }
};

// ---------- engine steps ----------

/** Below this, a match is a guess (e.g. "iphone charger" -> "moong whole" at 0.32); real
 *  misspellings ("biskut", "millk", "gothamapindi") score 0.6+. Guesses start as "skipped". */
const MIN_MATCH = 0.5;

/** Transcript -> matched catalogue items (for the Verification screen). */
export async function analyse(transcript: string): Promise<MatchedItem[]> {
  const products = await getProducts();
  const spoken = parseTranscript(transcript);
  return matchItems(spoken, products).map((m, i) =>
    m.productId > 0 && m.confidence < MIN_MATCH
      ? { ...m, productId: 0, productCode: "", name: spoken[i].name, confidence: 0, needsVerification: true }
      : m,
  );
}

export interface SingleShopTotal { shop: string; totalPaise: number }

export interface PricedResult {
  proposal: Proposal;
  warnings: string[];
  shops: Shop[];
  /** Landed total if the whole list were bought on one shop (null = an item is missing there). */
  singleShop: (SingleShopTotal & { complete: boolean })[];
}

/** Confirmed items -> cheapest landed-cost proposal, double-checked against fresh prices. */
export async function price(items: MatchedItem[]): Promise<PricedResult> {
  const known = items.filter((i) => i.productId > 0);
  const ids = [...new Set(known.map((i) => i.productId))];
  const [shops, prices, fees, offers] = await Promise.all([getShops(), getPrices(ids), getFees(), getOffers()]);

  const first = optimiseCart(items, prices, fees, shops, offers);

  // Section-6 double-check: re-read prices and fees just before proposing.
  const [freshPrices, freshFees] = await Promise.all([getPrices(ids), getFees()]);
  const checked = verifyAndPropose(first, items, freshPrices, freshFees, shops, offers);
  const proposal = checked.proposal;
  proposal.reason = await generateReason(proposal, known, freshPrices, freshFees, serverReason);

  const singleShop = shops.map((s) => {
    const p = optimiseCart(known, freshPrices, freshFees, [s], offers);
    return { shop: s.name, totalPaise: p.totalPaise, complete: p.unavailableItems.length === 0 && p.cards.length > 0 };
  });

  return { proposal, warnings: checked.warnings, shops, singleShop };
}
