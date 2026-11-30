// CartPilot voice routes — Gnani Prisma (STT), Timbre (TTS) and the Gemini reason call.
// Web-standard (Request -> Response), so the same code runs in two places:
//   - server/voice.js   (local / Docker, http://localhost:8787)
//   - api/*.js          (Vercel serverless functions, same origin as the app)
// Keys come from the environment ONLY (server/.env locally, Vercel "Secret" env vars online).
// Never VITE_*: those are baked into the browser bundle.
// Every route works with no keys: it answers { error: "key not set" } so the app
// falls back to browser speech / typing / the template reason.

const env = (k) => (process.env[k] || "").trim() || undefined;

// Read config per request, so env loaded after import (server/.env) is picked up.
function cfg() {
  const gnaniKey = env("GNANI_API_KEY");
  return {
    gnaniKey,
    sttUrl: env("GNANI_STT_URL") || "https://api.vachana.ai/stt/v3",
    sttModel: env("GNANI_STT_MODEL") || "prisma-v3.0",
    // en-IN still understands Hindi/Telugu speech but writes it in Latin letters
    // ("do kilo aata", "palu"), which is what the engine matches. With "en-IN,hi-IN,te-IN"
    // Gnani switches to Devanagari/Telugu script and the engine finds nothing.
    sttLanguage: env("GNANI_LANGUAGE") || "en-IN",
    timbreKey: env("TIMBRE_API_KEY") || gnaniKey,
    ttsUrl: env("TIMBRE_TTS_URL") || "https://api.vachana.ai/api/v1/tts/inference",
    ttsModel: env("TIMBRE_MODEL") || "timbre-v2.5",
    ttsVoice: env("TIMBRE_VOICE") || "Nalini", // case-sensitive, per-model catalog
    ttsLanguage: env("TIMBRE_LANGUAGE") || "en-IN",
    geminiKey: env("GEMINI_API_KEY"),
    geminiModel: env("GEMINI_MODEL") || "gemini-3.5-flash-lite",
  };
}
const GEMINI_FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];
const MAX_AUDIO = 4 * 1024 * 1024; // Vercel request limit is 4.5 MB; 28 s of 16 kHz WAV is ~0.9 MB

export function keys() {
  const c = cfg();
  return { gnani: Boolean(c.gnaniKey), timbre: Boolean(c.timbreKey), gemini: Boolean(c.geminiKey) };
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...CORS } });

/** Gnani error bodies come in a few shapes; pull out something readable. */
function gnaniError(status, body) {
  const msg = body?.error?.message ?? body?.message ?? body?.detail?.error_code ??
    (Array.isArray(body?.detail) ? body.detail.map((d) => d.msg).join("; ") : undefined);
  return `gnani HTTP ${status}${msg ? `: ${msg}` : ""}`;
}

// POST /api/stt   body: audio (WAV from the browser; Docker also converts webm/ogg via ffmpeg)
async function stt(request, { convert } = {}) {
  const c = cfg();
  if (!c.gnaniKey) return json(503, { error: "key not set", service: "gnani" });
  let audio = Buffer.from(await request.arrayBuffer());
  if (!audio.length) return json(400, { error: "empty audio" });
  if (audio.length > MAX_AUDIO) return json(413, { error: "audio too long (max ~28 s)" });
  const isWav = audio.subarray(0, 4).toString("ascii") === "RIFF";
  if (!isWav) {
    // Gnani does not list webm. The browser normally sends WAV; Docker can convert the rest.
    if (!convert) return json(415, { error: "send 16 kHz WAV audio" });
    audio = await convert(audio);
  }
  const form = new FormData();
  form.append("audio_file", new Blob([audio], { type: "audio/wav" }), "speech.wav");
  form.append("model", c.sttModel);
  form.append("language_code", c.sttLanguage);
  const r = await fetch(c.sttUrl, {
    method: "POST",
    headers: { "X-API-Key-ID": c.gnaniKey },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.success === false) return json(502, { error: gnaniError(r.status, data) });
  return json(200, { transcript: data.transcript ?? "", language: data.detected_language_code ?? null });
}

// POST /api/tts   { text }  ->  audio bytes
async function tts(request) {
  const c = cfg();
  if (!c.timbreKey) return json(503, { error: "key not set", service: "timbre" });
  const { text } = await request.json().catch(() => ({}));
  if (!text || typeof text !== "string") return json(400, { error: "text required" });
  const r = await fetch(c.ttsUrl, {
    method: "POST",
    headers: { "X-API-Key-ID": c.timbreKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: text.slice(0, 500),
      model: c.ttsModel,
      voice: c.ttsVoice,
      language: c.ttsLanguage,
      speed: 1.0,
      audio_config: { sample_rate: 24000, num_channels: 1, sample_width: 2, encoding: "linear_pcm", container: "wav" },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    return json(502, { error: gnaniError(r.status, body).replace("gnani", "timbre") });
  }
  return new Response(await r.arrayBuffer(), {
    status: 200,
    headers: { "Content-Type": r.headers.get("content-type") || "audio/wav", ...CORS },
  });
}

// POST /api/reason   { items, prices, fees, totalPaise, savingPaise, cards? }  ->  { reason }
// The engine computes every number; Gemini only words one sentence from them.
// If the key is missing, or the reply does not contain the real saving, answer
// { reason: null, error } and the engine uses its template reason.
async function reason(request) {
  const c = cfg();
  if (!c.geminiKey) return json(503, { reason: null, error: "key not set", service: "gemini" });
  const analysis = await request.json().catch(() => ({}));
  if (!Number.isInteger(analysis.savingPaise) || !Number.isInteger(analysis.totalPaise)) {
    return json(400, { reason: null, error: "totalPaise and savingPaise (integers) required" });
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
  const models = [...new Set([c.geminiModel, ...GEMINI_FALLBACK_MODELS])];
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
          headers: { "Content-Type": "application/json", "x-goog-api-key": c.geminiKey },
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
      if (!text || !text.includes(savingRupees)) return json(200, { reason: null, error: "ungrounded reply" });
      return json(200, { reason: text, model });
    } catch (err) {
      errors.push(`${model}: ${err.name === "TimeoutError" ? "timeout" : err.message}`);
    }
  }
  return json(502, { reason: null, error: `gemini unavailable (${errors.join("; ")})` });
}

const routes = {
  "GET /health": () => json(200, { ok: true, keys: keys() }),
  "GET /api/voice/status": () => json(200, keys()),
  "POST /api/stt": stt,
  "POST /api/tts": tts,
  "POST /api/reason": reason,
};

/** Route one request. `opts.convert` (Docker only) turns non-WAV audio into 16 kHz WAV. */
export async function handle(request, opts = {}) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const route = routes[`${request.method} ${new URL(request.url).pathname}`];
  if (!route) return json(404, { error: "not found" });
  try {
    return await route(request, opts);
  } catch (err) {
    console.error(`[voice] ${request.method} ${request.url}:`, err.message);
    return json(500, { error: err.message });
  }
}
