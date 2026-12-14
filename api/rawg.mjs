// api/rawg.mjs — Vercel Serverless Function

const RAWG_BASE = "https://api.rawg.io/api";
const ALLOWED_PATH = /^\/(genres|games(\/\d+\/stores)?)$/;

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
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
    url.searchParams.set("key", apiKey);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined) url.searchParams.set(k, String(v));
    });

    const r = await fetch(url.toString());
    if (!r.ok) {
      return res.status(r.status).json({ error: `RAWG ${r.status}` });
    }

    const data = await r.json();
    return res.status(200).json(data);
  } catch (err) {
    console.error("RAWG proxy error:", err);
    return res.status(500).json({ error: err.message || "Internal proxy error." });
  }
}
