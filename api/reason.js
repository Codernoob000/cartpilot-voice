// Vercel serverless function: POST /api/reason. Shared logic in server/handlers.js.
// Keys come from Vercel env vars (Secret, server-side): GNANI_API_KEY, GEMINI_API_KEY.
import { handle } from "../server/handlers.js";

export function POST(request) {
  return handle(request);
}
