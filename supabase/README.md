# Backend — Supabase, data layer, voice server (Ravi)

Mock data only: three per-shop CSVs (Blinkit, Swiggy Instamart, Zepto), 300 products each.
No live shop data, no partnership.

## Files

| Path | What |
|---|---|
| `supabase/seed/*_dataset.csv` | Source of truth — one file per shop |
| `supabase/schema.sql` | 5 tables + RLS (public read, no anon write) |
| `supabase/seed/import.py` | CSVs → `seed.sql` + `src/data/fallback.ts`. Validates the files first. |
| `supabase/seed/seed.sql` | Generated. 3 shops, 300 products, 900 prices, 3 fee rows, 0 offers |
| `supabase/seed_check.sql` | Seed check in the SQL editor |
| `supabase/check-catalog.ts` | Seed check through `catalog.ts` (fallback or Supabase) |
| `src/lib/supabase.ts` | Anon-key REST client (no npm dependency) |
| `src/lib/catalog.ts` | `getPrices`, `getFees`, `getOffers`, `searchProducts`, `getShops`, `getProducts` |
| `src/data/fallback.ts` | Generated offline copy of the three CSVs |
| `server/voice.js` | Gnani STT / Timbre TTS / Gemini reason proxy |

## Set up Supabase (once)

1. Create a free Supabase project.
2. SQL editor → run `supabase/schema.sql`.
3. SQL editor → run `supabase/seed/seed.sql`.
4. SQL editor → run `supabase/seed_check.sql`. Expected: Blinkit 7500/20700/9000,
   Zepto 8000/17500/9500, Instamart 8300/17200/10000 paise; fees 2500/2000/3000, all free above 15000.
5. Project Settings → API → put the **URL** and **anon** key in `.env` (see `.env.example`).
   The `service_role` key never goes in the repo, chat or any file.

If the CSVs change: `python3 supabase/seed/import.py`, then re-run `seed.sql` (it clears and reloads).

## Seed check through the data layer

```bash
npx tsx supabase/check-catalog.ts                                   # bundled fallback
VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npx tsx supabase/check-catalog.ts   # Supabase
```

## Using `catalog.ts`

Every function reads Supabase if configured and silently falls back to the bundled copy if not.
Money is integer paise. Shapes are the section 6 contracts.

**Shop names (team decision, 28 Nov):** the `shop` field is always exactly `"Blinkit"`, `"Swiggy Instamart"`
or `"Zepto"`, everywhere (engine, proposal cards, prepared carts). Section 6's example uses `"Instamart"`;
use `"Swiggy Instamart"` instead.

**Cherish (engine)** — prices + fees for the worked example:

```ts
import { getProducts, getPrices, getFees } from "../lib/catalog";

const catalog = await getProducts();          // 300 × { id, code, name, unit, aliases, ... } for matching
const prices = await getPrices([1, 46, 56]);  // atta, milk, onions
// → [{ shop: "Blinkit", productId: 1, pricePaise: 7500, inStock: true }, ... 9 rows]
const fees = await getFees();                 // all three shops (or getFees(1) for Blinkit only)
// → [{ shop: "Blinkit", deliveryFeePaise: 2500, freeAbovePaise: 15000 }, ...]
```

**Rithvik (frontend)** — ETA for the proposal cards, and the voice server status:

```ts
import { getShops, catalogSource } from "./lib/catalog";

const shops = await getShops();
// → [{ id: 1, name: "Blinkit", slug: "blinkit", etaMin: 18, platformRating: 4.3 }, ...]
catalogSource(); // "supabase" | "fallback"

const voice = await fetch(`${import.meta.env.VITE_VOICE_URL}/api/voice/status`).then(r => r.json());
// → { gnani: false, timbre: false, gemini: false }  → show "Voice needs a key — key not set"
```

## Voice server

The routes live in `server/handlers.js` and run in two places:

- **Local / Docker:** `docker compose up` (or `node server/voice.js`) on `:8787`. Keys in `server/.env`.
- **Vercel:** `api/*.js` serverless functions on the same site. Keys as Vercel env vars of type
  **Secret** (`GNANI_API_KEY`, `GEMINI_API_KEY`), never `VITE_*`.

Every key is optional. The browser converts recordings to 16 kHz WAV before upload, so no ffmpeg is
needed on Vercel (Docker still has it as a backup).

| Route | Body | Reply |
|---|---|---|
| `GET /api/voice/status` | — | `{ gnani, timbre, gemini }` booleans |
| `POST /api/stt` | raw audio (webm/ogg/mp4) | `{ transcript }` or 503 `{ error: "key not set" }` |
| `POST /api/tts` | `{ text }` | audio, or 503 `{ error: "key not set" }` |
| `POST /api/reason` | `{ items, prices, fees, totalPaise, savingPaise }` | `{ reason }`, or `{ reason: null, error }` → engine uses the template |

The reason route rejects any Gemini reply that does not contain the real saving (e.g. "18").
Gnani Prisma STT, Timbre TTS and Gemini were all tested end to end on 29 Nov (Docker + Chrome).
