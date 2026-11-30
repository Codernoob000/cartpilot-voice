// Vercel serverless function: GET /api/voice/status -> { gnani, timbre, gemini } booleans.
import { handle } from "../../server/handlers.js";

export function GET(request) {
  return handle(request);
}
