// api/xbox.mjs — Vercel Serverless Function (Xbox Live proxy via OpenXBL)

import { applySecurity } from "./_security.mjs";

const XBL_BASE = "https://xbl.io/api/v2";
const GAMERTAG_RE = /^[a-zA-Z0-9 #_-]{1,32}$/;
const XUID_RE = /^\d{10,20}$/;

function extractXboxProfile(data, fallbackGt) {
  if (!data || typeof data !== "object") return null;

  // Format 1: { profileUsers: [{ id, settings: [{ id, value }] }] }
  const pu = data.profileUsers?.[0];
  if (pu?.id) {
    const settings = Array.isArray(pu.settings) ? pu.settings : [];
    const get = (k) => settings.find((s) => s.id === k)?.value;
    return {
      xuid: String(pu.id),
      gamertag: get("Gamertag") || get("ModernGamertag") || fallbackGt,
      avatar: get("GameDisplayPicRaw") || null,
    };
  }

  // Format 2: { people: [{ xuid, gamertag, modernGamertag, displayPicRaw }] }
  const person = data.people?.[0] ?? (data.xuid ? data : null);
  if (person?.xuid) {
    return {
      xuid: String(person.xuid),
      gamertag: person.gamertag || person.modernGamertag || fallbackGt,
      avatar: person.displayPicRaw || null,
    };
  }

  return null;
}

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
      const variants = gt.includes("#") ? [gt, gt.replace("#", "")] : [gt];
      let profile = null;
      let authFailed = false;
      for (const candidate of variants) {
        for (const url of [
          `${XBL_BASE}/search/${encodeURIComponent(candidate)}`,
          `${XBL_BASE}/friends/search?gt=${encodeURIComponent(candidate)}`,
        ]) {
          const r = await fetch(url, { headers });
          if (r.status === 401 || r.status === 403) {
            authFailed = true;
            continue;
          }
          if (!r.ok) continue;
          const data = await r.json().catch(() => null);
          const parsed = extractXboxProfile(data, gt);
          if (parsed) {
            profile = parsed;
            break;
          }
        }
        if (profile) break;
      }
      if (!profile) {
        if (authFailed) {
          return res.status(502).json({ error: "OpenXBL rejected the API key. Double-check XBL_API_KEY in Vercel." });
        }
        return res.status(404).json({ error: "Xbox Gamertag not found. Check spelling (try with or without spaces/#)." });
      }
      return res.status(200).json(profile);
    }

    if (action === "games") {
      const id = String(xuid ?? "").trim();
      if (!id || !XUID_RE.test(id)) {
        return res.status(400).json({ error: "Invalid or missing Xbox XUID." });
      }

      let titles = null;
      for (const url of [
        `${XBL_BASE}/achievements/player/${id}`,
        `${XBL_BASE}/player/titleHistory/${id}`,
      ]) {
        const r = await fetch(url, { headers });
        if (!r.ok) continue;
        const data = await r.json().catch(() => null);
        if (Array.isArray(data?.titles)) {
          titles = data.titles;
          break;
        }
      }

      if (!titles) {
        return res.status(502).json({
          error: "Could not load Xbox games. Make sure your Xbox privacy setting for Game & app history is set to Everyone.",
        });
      }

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
