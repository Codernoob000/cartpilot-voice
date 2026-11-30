![CartPilot Voice — Speak your grocery list. We find the lowest total.](docs/banner.svg)

**Speak your grocery list. We find the lowest total.**

CartPilot Voice is a voice-first grocery shopping prototype: speak a list in your own language, and it compares Blinkit, Swiggy Instamart and Zepto, splits the cart across shops when that is cheaper, and prepares the carts only after you approve. It never pays and never places an order — you pay in the shop apps.

Built by Team Strawhats.

- **Live demo:** https://cartpilot-voice.vercel.app/

[The problem](#the-problem) · [A sample run](#a-sample-run) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Quick start](#quick-start) · [Project structure](#project-structure) · [Team](#team)

## The problem

The same grocery list costs a different amount on Blinkit, Zepto and Swiggy Instamart — and the cheapest shop changes with the list. Checking three apps by hand takes time, so most people just pay the first price they see.

That adds up: around 33 million people in India use quick commerce every month, across 150+ cities (RedSeer, July 2025). CartPilot does the checking for them — speak the list once, and it works out the cheapest way to buy it, then waits for a clear yes before preparing anything.

## A sample run

![One list, three shops: Blinkit alone ₹447, Zepto alone ₹430, Swiggy Instamart alone ₹438, CartPilot split ₹412, you save ₹18.](docs/sample-run.svg)

Say: *"2 kilos atta, 1 litre milk, 1 kilo onions"*

| | Total |
|---|---|
| Blinkit alone | ₹447 |
| Zepto alone | ₹430 |
| Swiggy Instamart alone | ₹438 |
| **CartPilot split** | **₹412** |

The split: Blinkit — atta 2 kg (₹150) + onions 1 kg (₹90) = ₹240; Swiggy Instamart — milk 1 L (₹172). **You save ₹18** against the cheapest single shop (Zepto, ₹430). Delivery fees are ₹0 on this basket — every subtotal is above the ₹150 free-delivery threshold.

This is a sample run of the app on its mock catalog, not a benchmark.

## Screenshots

The five screens, in order. Taken from the running app (localhost, 28 Nov 2026).

![Home — "Say your grocery list. We find the lowest total."](docs/screenshots/1-home.png)

![Listening — the waveform ring around the Pulse Cart while you speak.](docs/screenshots/2-listening.png)

![Verification — what the app heard. Tap any item to fix it before anything is priced.](docs/screenshots/3-verification.png)

![Checking — one shop at a time: prices, delivery fee and offers, then a double-check.](docs/screenshots/4-checking.png)

![Proposal — lowest total ₹412, you save ₹18, slide to confirm.](docs/screenshots/5-proposal.png)

## How it works

![Five steps: Speak, Check, Compare, Proposal, Approve.](docs/user-flow.svg)

Five screens, one flow: **Home → Listening → Verification → Checking → Proposal**.

1. **Speak** — Gnani Prisma speech-to-text (en-IN: it understands Hindi and Telugu speech and writes it in Latin letters the engine can match). If the mic is blocked or no voice key is set, the browser's speech recognition takes over, then typing.
2. **Verify** — the app shows exactly what it heard. Tap any item to fix its quantity or product before anything is priced. Low-confidence matches are flagged, never guessed.
3. **Check** — the engine prices the list on all three shops, in integer paise, including delivery fees and free-delivery thresholds.
4. **Propose** — the cheapest landed total, with one proof card per shop (items, subtotal, fee, ETA) and a one-sentence reason. A second, fresh price read happens right before the proposal, so a price that changed mid-flow cannot slip through.
5. **Approve** — slide to confirm. Only then are the carts prepared. Payment stays in the Blinkit and Instamart apps.

## How the pieces fit together

![Architecture: you speak to the web app; the app talks to the voice server and the engine; the engine reads price data; you approve; carts are prepared.](docs/architecture.svg)

Three parts do the work. The **web app** (React 19, Vite, Tailwind) is what you see and speak to. The **engine** (pure TypeScript, `src/engine/`) does all the maths — it never lets the language model near a price. The **voice server** (Node 20, no dependencies) turns speech into text and text into speech, and asks Gemini for the one reason sentence.

Prices come from **Supabase Postgres** (300 products, 900 prices, fees for 3 shops). If Supabase is unreachable, the app falls back to a bundled copy of the same data, so the full flow works with no keys and no network.

### The engine never lets the LLM do maths

All pricing lives in `src/engine/`: parse → match → optimise → verify → reason.

- **Parse** — understands quantities in English, Hindi and Telugu (*do kilo*, *rendu*, *aadha*…).
- **Match** — fuzzy matching against the 300-product catalog, with a confidence score; anything below the threshold is flagged for the user to fix.
- **Optimise** — exact search over shop splits, in integer paise, with delivery fees and offers.
- **Verify** — re-reads prices and fees just before proposing, and reports anything that changed.
- **Reason** — Gemini writes one plain sentence from the computed result, accepted only if it contains the real saving figure; otherwise the engine's own template sentence is used.

### Data

- **Shops:** Blinkit, Swiggy Instamart, Zepto — 300 products, 900 prices, 3 fee rules, 0 offers.
- **Delivery fees:** Blinkit ₹25, Swiggy Instamart ₹20, Zepto ₹30 — free above ₹150. ETAs: 18 / 22 / 15 min.
- **Source:** `supabase/seed/*_dataset.csv` (one file per shop), loaded into Supabase Postgres (5 tables, RLS public read-only). The app reads Supabase when configured and silently falls back to a bundled copy of the same data (`src/data/fallback.ts`).
- **Mock data only.** No live shop prices and no partnership with Blinkit, Zepto or Swiggy Instamart.

### Voice

A zero-dependency Node 20 proxy (`server/voice.js`, port 8787) shares its handlers with Vercel serverless functions (`api/`), so the same code runs locally, in Docker and on Vercel. Tested end to end on 29 Nov 2026 (Docker + Chrome).

| Route | What it does |
|---|---|
| `GET /api/voice/status` | `{ gnani, timbre, gemini }` — which keys are set |
| `POST /api/stt` | Audio → transcript (Gnani Prisma v3.0) |
| `POST /api/tts` | Text → speech (Timbre v2.5, voice Nalini) |
| `POST /api/reason` | One grounded reason sentence (Gemini 3.5-flash-lite) |

Every key is optional. A missing key makes that route answer `503 { "error": "key not set" }` and the app degrades gracefully. The browser converts recordings to 16 kHz mono WAV before upload, so no ffmpeg is needed on Vercel.

## Quick start

### One command (Docker)

```bash
docker compose up
```

App on http://localhost:5173, voice server on :8787. This works with **no `.env` files at all** — the bundled catalog and the type-instead fallback carry the whole flow.

### Local development

```bash
npm install
npm run dev            # app on http://localhost:5173
node server/voice.js   # voice server on :8787 (ffmpeg needed for non-WAV audio)
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | `tsc -b && vite build` |
| `npm run lint` | OxLint |
| `npm run preview` | Serve the production build |

### Environment variables

Copy the examples — `cp .env.example .env` and `cp server/.env.example server/.env`. `server/.env` is gitignored; never commit it.

**Frontend (`.env`) — public values only:**

| Variable | What it is |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Publishable (anon) key — public by design; RLS makes every table read-only for it |
| `VITE_VOICE_URL` | Voice server URL (default `http://localhost:8787`) |

Leave the Supabase lines empty to use the bundled offline catalog. **Never put the `service_role` key in the repo.**

**Voice server (`server/.env`) — secret, server-side only:**

| Variable | What it is |
|---|---|
| `GNANI_API_KEY` | Gnani Vachana key — covers Prisma STT and Timbre TTS |
| `GEMINI_API_KEY` | Gemini key for the one-sentence reason |

Optional overrides (defaults in `server/.env.example`): STT/TTS URLs, models, language, TTS voice, Gemini model.

On Vercel, set `GNANI_API_KEY` and `GEMINI_API_KEY` as **Secret** environment variables — never as `VITE_*`, which are baked into the browser bundle.

## Project structure

```
cartpilot-voice/
├── docs/                        # README images: banner, architecture, user flow, sample run (SVG)
│   └── screenshots/             # The five screens, from the running app (PNG)
├── src/
│   ├── App.tsx                  # 5-screen flow: Home → Listening → Verification → Checking → Proposal
│   ├── components/              # Home, Listening, Verification, Checking, Proposal, PulseCart
│   ├── engine/                  # Pure-TypeScript core: parse, match, optimise, verify, reason (+ tests)
│   ├── lib/                     # catalog.ts (Supabase + bundled fallback), flow.ts, supabase.ts
│   └── data/fallback.ts         # Generated offline copy of the three shop catalogs
├── server/                      # Zero-dependency Node voice proxy (Gnani + Timbre + Gemini)
├── api/                         # Vercel serverless functions sharing server/handlers.js
├── supabase/
│   ├── schema.sql               # 5 tables + RLS (public read, no anon write)
│   └── seed/                    # *_dataset.csv source of truth, import.py, seed.sql
├── docker-compose.yml           # One command: app :5173 + voice :8787
├── Dockerfile
└── vercel.json
```

## Rebuilding the catalog

If the CSVs change:

```bash
python3 supabase/seed/import.py   # regenerates seed.sql and src/data/fallback.ts
```

Then run `supabase/schema.sql`, `supabase/seed/seed.sql` and `supabase/seed_check.sql` in the Supabase SQL editor. Expected seed check: Blinkit 7500/20700/9000, Zepto 8000/17500/9500, Instamart 8300/17200/10000 paise; fees 2500/2000/3000, all free above 15000.

Or verify through the data layer:

```bash
npx tsx supabase/check-catalog.ts   # bundled fallback; set VITE_* to check Supabase
```

## Team

**Strawhats** — Rithvik Gattu (frontend), Cherish Yepuru (engine), Pole Raviteja (backend).

## What CartPilot does not do

- **Never pays, never places orders.** There is no payment code; approved carts are only prepared.
- **No live prices.** The catalog is a seeded mock; prices come from the CSVs, not the shops.
- **No LLM maths.** The language model writes one sentence. Every rupee is computed by the engine.

## Licence

Not yet chosen.
