// Supabase client (anon key only). Thin wrapper over Supabase's REST API with fetch,
// so it adds no npm dependency and works in the browser, in Node and in tests.
// The anon key is public by design; RLS makes every table read-only for it.
// The service_role key must NEVER appear in this repo.

function readEnv(name: string): string | undefined {
  // Vite (browser) exposes VITE_* on import.meta.env; Node/tests use process.env.
  const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const nodeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return viteEnv?.[name] ?? nodeEnv?.[name];
}

export const SUPABASE_URL = readEnv("VITE_SUPABASE_URL")?.replace(/\/$/, "");
export const SUPABASE_ANON_KEY = readEnv("VITE_SUPABASE_ANON_KEY");

export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const TIMEOUT_MS = 4000;

/** GET /rest/v1/<table>?<query>. Throws on missing config, timeout or a non-2xx reply. */
export async function selectRows<T>(table: string, query: string): Promise<T[]> {
  if (!supabaseConfigured) throw new Error("Supabase not configured");
  // Legacy anon keys are JWTs (eyJ...) and also go in Authorization; new publishable
  // keys (sb_publishable_...) go in the apikey header only.
  const headers: Record<string, string> = { apikey: SUPABASE_ANON_KEY! };
  if (SUPABASE_ANON_KEY!.startsWith("eyJ")) headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Supabase ${table}: HTTP ${res.status}`);
  return (await res.json()) as T[];
}
