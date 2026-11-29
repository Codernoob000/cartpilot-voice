// CartPilot voice server — proxies Gnani Prisma (STT), Timbre (TTS) and the Gemini reason call.
// Keys live in server/.env ONLY (never in the frontend, never committed).
// Every route works with no keys: it answers { error: "key not set" } so the app
// falls back to browser speech / typing / the template reason.
// No npm dependencies — Node 20+ built-ins only. ffmpeg is needed for STT audio conversion.

import http from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// ---------- env: load server/.env if it exists (it is optional) ----------
const envFile = path.join(path.dirname(fileURLToPath(import.meta.url)), ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith("#") && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}
const env = (k) => (process.env[k] || "").trim() || undefined;

const PORT = Number(env("PORT") || 8787);
// Gnani Vachana platform (docs.gnani.ai): one key for Prisma STT and Timbre TTS,
// sent in the X-API-Key-ID header.
const GNANI_API_KEY = env("GNANI_API_KEY");
const GNANI_STT_URL = env("GNANI_STT_URL") || "https://api.vachana.ai/stt/v3";
const GNANI_STT_MODEL = env("GNANI_STT_MODEL") || "prisma-v3.0";
// Prisma v3.0 takes 1–4 comma-separated codes, so mixed English/Hindi/Telugu lists work.
const GNANI_LANGUAGE = env("GNANI_LANGUAGE") || "en-IN,hi-IN,te-IN";
const TIMBRE_API_KEY = env("TIMBRE_API_KEY") || GNANI_API_KEY;
const TIMBRE_TTS_URL = env("TIMBRE_TTS_URL") || "https://api.vachana.ai/api/v1/tts/inference";
const TIMBRE_MODEL = env("TIMBRE_MODEL") || "timbre-v2.5";
const TIMBRE_VOICE = env("TIMBRE_VOICE") || "Nalini";        // case-sensitive, per-model catalog
const TIMBRE_LANGUAGE = env("TIMBRE_LANGUAGE") || "en-IN";
const GEMINI_API_KEY = env("GEMINI_API_KEY");
const GEMINI_MODEL = env("GEMINI_MODEL") || "gemini-3.5-flash-lite";
const GEMINI_FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];

const keys = () => ({
  gnani: Boolean(GNANI_API_KEY),
  timbre: Boolean(TIMBRE_API_KEY),
  gemini: Boolean(GEMINI_API_KEY),
});

/** Gnani error bodies come in a few shapes; pull out something readable. */
function gnaniError(status, body) {
  const msg = body?.error?.message ?? body?.message ?? body?.detail?.error_code ??
    (Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join("; ") : undefined);
  return `gnani HTTP ${status}${msg ? `: ${msg}` : ""}`;
}

// ---------- helpers ----------
const MAX_BODY = 10 * 1024 * 1024;

function send(res, status, body, type = "application/json") {
  res.writeHead(status, {
    "Content-Type": type,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error("body too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/** Any browser recording (webm/ogg/mp4) -> 16 kHz mono 16-bit WAV for STT. */
function toWav16k(input) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", "pipe:0",
      "-ar", "16000", "-ac", "1", "-sample_fmt", "s16", "-f", "wav", "pipe:1"]);
    const out = [];
    let err = "";
    ff.stdout.on("data", (c) => out.push(c));
    ff.stderr.on("data", (c) => { err += c; });
    ff.on("error", (e) => reject(new Error(`ffmpeg not available: ${e.message}`)));
    ff.on("close", (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg failed: ${err}`))));
    ff.stdin.end(input);
  });
}

// ---------- routes ----------

// POST /api/stt   body: raw audio (Content-Type audio/webm etc.)  ->  { transcript }
async function stt(req, res) {
  if (!keys().gnani) return send(res, 503, { error: "key not set", service: "gnani" });
  const audio = await readBody(req);
  if (!audio.length) return send(res, 400, { error: "empty audio" });
  // Browsers record webm/opus (Gnani does not list webm), so normalise to 16 kHz mono WAV.
  // Gnani REST limit: 30 s per clip.
  const isWav = audio.subarray(0, 4).toString("ascii") === "RIFF";
  const wav = isWav ? audio : await toWav16k(audio);
  const form = new FormData();
  form.append("audio_file", new Blob([wav], { type: "audio/wav" }), "speech.wav");
  form.append("model", GNANI_STT_MODEL);
  form.append("language_code", GNANI_LANGUAGE);
  const r = await fetch(GNANI_STT_URL, {
    method: "POST",
    headers: { "X-API-Key-ID": GNANI_API_KEY },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.success === false) return send(res, 502, { error: gnaniError(r.status, data) });
  return send(res, 200, { transcript: data.transcript ?? "", language: data.detected_language_code ?? null });
}

// POST /api/tts   { text }  ->  audio bytes
async function tts(req, res) {
  if (!keys().timbre) return send(res, 503, { error: "key not set", service: "timbre" });
  const { text } = JSON.parse((await readBody(req)).toString() || "{}");
  if (!text || typeof text !== "string") return send(res, 400, { error: "text required" });
  const r = await fetch(TIMBRE_TTS_URL, {
    method: "POST",
    headers: { "X-API-Key-ID": TIMBRE_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: text.slice(0, 500),
      model: TIMBRE_MODEL,
      voice: TIMBRE_VOICE,
      language: TIMBRE_LANGUAGE,
      speed: 1.0,
      audio_config: { sample_rate: 24000, num_channels: 1, sample_width: 2, encoding: "linear_pcm", container: "wav" },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    return send(res, 502, { error: gnaniError(r.status, body).replace("gnani", "timbre") });
  }
  return send(res, 200, Buffer.from(await r.arrayBuffer()), r.headers.get("content-type") || "audio/wav");
}

// POST /api/reason   { items, prices, fees, totalPaise, savingPaise, cards? }  ->  { reason }
// The engine computes every number; Gemini only words one sentence from them.
// If the key is missing, or the reply does not contain the real saving, answer
// { reason: null, error } and the engine uses its template reason.
async function reason(req, res) {
  if (!keys().gemini) return send(res, 503, { reason: null, error: "key not set", service: "gemini" });
  const analysis = JSON.parse((await readBody(req)).toString() || "{}");
  if (!Number.isInteger(analysis.savingPaise) || !Number.isInteger(analysis.totalPaise)) {
    return send(res, 400, { reason: null, error: "totalPaise and savingPaise (integers) required" });
  }
  const savingRupees = String(Math.round(analysis.savingPaise / 100));
  const prompt = [
    "You write ONE short plain-English sentence for a grocery price-comparison app in India.",
    "Use ONLY the numbers in the JSON below. Money is in paise; show rupees with the ₹ sign (divide by 100).",
    `The sentence must start with "You save ₹${savingRupees} because" and name which items are cheaper on which shop.`,
    "No emojis, no markdown, no other numbers than those given, at most 30 words.",
    "",
    JSON.stringify(analysis),
  ].join("\n");
  // Gemini is intermittently 404/503 under load, so try a few Flash models inside one
  // overall deadline. The reason is a nice-to-have: on failure the engine uses its template.
  const models = [...new Set([GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS])];
  const deadline = Date.now() + 12000;
  const errors = [];
  for (const model of models) {
    const left = deadline - Date.now();
    if (left < 1000) break;
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
          }),
          signal: AbortSignal.timeout(Math.min(left, 8000)),
        },
      );
      if (!r.ok) { errors.push(`${model}: HTTP ${r.status}`); continue; }
      const data = await r.json();
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim().split("\n")[0];
      // Grounding guard (plan section 6): must contain the real saving figure.
      if (!text || !text.includes(savingRupees)) return send(res, 200, { reason: null, error: "ungrounded reply" });
      return send(res, 200, { reason: text, model });
    } catch (err) {
      errors.push(`${model}: ${err.name === "TimeoutError" ? "timeout" : err.message}`);
    }
  }
  return send(res, 502, { reason: null, error: `gemini unavailable (${errors.join("; ")})` });
}

// ---------- server ----------
const routes = {
  "GET /health": (_req, res) => send(res, 200, { ok: true, keys: keys() }),
  "GET /api/voice/status": (_req, res) => send(res, 200, keys()),
  "POST /api/stt": stt,
  "POST /api/tts": tts,
  "POST /api/reason": reason,
};

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, "", "text/plain");
  const handler = routes[`${req.method} ${new URL(req.url, "http://x").pathname}`];
  if (!handler) return send(res, 404, { error: "not found" });
  try {
    await handler(req, res);
  } catch (err) {
    console.error(`[voice] ${req.method} ${req.url}:`, err.message);
    if (!res.headersSent) send(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  const k = keys();
  console.log(`[voice] listening on :${PORT}  gnani=${k.gnani ? "set" : "key not set"}  ` +
    `timbre=${k.timbre ? "set" : "key not set"}  gemini=${k.gemini ? "set" : "key not set"}`);
});
