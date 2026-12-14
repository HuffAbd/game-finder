// api/rawg.mjs — Vercel Serverless Function

import { applySecurity } from "./_security.mjs";

const RAWG_BASE = "https://api.rawg.io/api";
const ALLOWED_PATH = /^\/(genres|games(\/\d{1,10}\/stores)?)$/;
const ALLOWED_PARAMS = new Set(["search", "page_size", "search_exact"]);

export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "GET, OPTIONS", rateLimit: 60, windowMs: 60_000 })) {
    return;
  }
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.RAWG_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "RAWG_API_KEY is not configured" });
  }

  const { path, ...params } = req.query;
  if (!path || typeof path !== "string" || !ALLOWED_PATH.test(path)) {
    return res.status(400).json({ error: "Invalid or missing RAWG path" });
  }

  try {
    const url = new URL(`${RAWG_BASE}${path}`);
    for (const [k, v] of Object.entries(params)) {
      if (ALLOWED_PARAMS.has(k) && v !== undefined) {
        url.searchParams.set(k, String(v).slice(0, 120));
      }
    }
    // Always set key last so client params can never override it
    url.searchParams.set("key", apiKey);

    const r = await fetch(url.toString());
    if (!r.ok) {
      return res.status(r.status).json({ error: `RAWG ${r.status}` });
    }

    const data = await r.json();
    const maxAge = path === "/genres" ? 86400 : 3600;
    res.setHeader("Cache-Control", `public, s-maxage=${maxAge}, stale-while-revalidate=86400`);
    return res.status(200).json(data);
  } catch (err) {
    console.error("RAWG proxy error:", err);
    return res.status(500).json({ error: "Failed to fetch game data." });
  }
}
