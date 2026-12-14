// api/xbox.mjs — Vercel Serverless Function (Xbox Live proxy via OpenXBL)

import { applySecurity } from "./_security.mjs";

const XBL_BASE = "https://xbl.io/api/v2";
const GAMERTAG_RE = /^[a-zA-Z0-9 #_-]{1,32}$/;
const XUID_RE = /^\d{10,20}$/;

export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "GET, OPTIONS", rateLimit: 30, windowMs: 60_000 })) {
    return;
  }
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.XBL_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "XBL_API_KEY is not configured on the server." });
  }

  const headers = {
    "X-Authorization": apiKey,
    Accept: "application/json",
    "Accept-Language": "en-US",
  };

  const { action, gamertag, xuid } = req.query;

  try {
    if (action === "profile") {
      const gt = String(gamertag ?? "").trim();
      if (!gt || !GAMERTAG_RE.test(gt)) {
        return res.status(400).json({ error: "Invalid or missing Xbox Gamertag." });
      }
      // OpenXBL lookup: try /search/{gt} first, then /friends/search?gt={gt} (and strip # if modern gamertag)
      const variants = gt.includes("#") ? [gt, gt.replace("#", "")] : [gt];
      let person = null;
      for (const candidate of variants) {
        for (const url of [
          `${XBL_BASE}/search/${encodeURIComponent(candidate)}`,
          `${XBL_BASE}/friends/search?gt=${encodeURIComponent(candidate)}`,
        ]) {
          const r = await fetch(url, { headers });
          if (!r.ok) continue;
          const data = await r.json().catch(() => null);
          const found = data?.people?.[0] ?? (data?.xuid ? data : null);
          if (found?.xuid) {
            person = found;
            break;
          }
        }
        if (person) break;
      }
      if (!person?.xuid) {
        return res.status(404).json({ error: "Xbox Gamertag not found. Check spelling (if it has a # suffix, try with or without #)." });
      }
      return res.status(200).json({
        xuid: String(person.xuid),
        gamertag: person.gamertag || person.modernGamertag || gt,
        avatar: person.displayPicRaw || null,
      });
    }

    if (action === "games") {
      const id = String(xuid ?? "").trim();
      if (!id || !XUID_RE.test(id)) {
        return res.status(400).json({ error: "Invalid or missing Xbox XUID." });
      }
      const r = await fetch(`${XBL_BASE}/player/titleHistory/${id}`, { headers });
      if (!r.ok) {
        return res.status(r.status === 403 ? 403 : 502).json({
          error: "Could not load Xbox games. Make sure your Xbox privacy settings allow others to see your game history.",
        });
      }
      const data = await r.json();
      const titles = data?.titles ?? [];
      const games = titles
        .filter((t) => t?.name && (!t.type || t.type === "Game"))
        .map((t) => ({
          id: String(t.titleId ?? ""),
          name: t.name,
          hours: 0,
          background: t.displayImage || null,
        }));

      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json({ games });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("Xbox proxy error:", err);
    return res.status(500).json({ error: "Failed to fetch Xbox data." });
  }
}
