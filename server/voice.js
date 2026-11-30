// CartPilot voice server (local / Docker, http://localhost:8787).
// The routes live in handlers.js and are shared with the Vercel functions in api/.
// Keys live in server/.env ONLY (never in the frontend, never committed).
// No npm dependencies — Node 20+ built-ins only. ffmpeg converts non-WAV audio for STT.

import http from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { handle, keys } from "./handlers.js";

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

const PORT = Number(process.env.PORT || 8787);
const MAX_BODY = 10 * 1024 * 1024;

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

// Node http <-> Web Request/Response adapter around the shared handlers.
const server = http.createServer(async (req, res) => {
  try {
    const body = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS" ? undefined : await readBody(req);
    const request = new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers: req.headers, body });
    const response = await handle(request, { convert: toWav16k });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(`[voice] ${req.method} ${req.url}:`, err.message);
    if (!res.headersSent) { res.writeHead(500, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: err.message })); }
  }
});

server.listen(PORT, () => {
  const k = keys();
  console.log(`[voice] listening on :${PORT}  gnani=${k.gnani ? "set" : "key not set"}  ` +
    `timbre=${k.timbre ? "set" : "key not set"}  gemini=${k.gemini ? "set" : "key not set"}`);
});
