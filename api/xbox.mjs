// api/xbox.mjs — Vercel Serverless Function (Xbox Live proxy via OpenXBL)

import { applySecurity } from "./_security.mjs";

const XBL_BASE = "https://api.xbl.io/v2";
const GAMERTAG_RE = /^[a-zA-Z0-9 #_-]{1,32}$/;
const XUID_RE = /^\d{10,20}$/;
const NON_GAME_RE = /\b(digital goodies|goodie pack|soundtrack|art\s?book|wallpapers?|bonus content|dedicated server|public test|test server|beta|demo|trial|companion app)\b/i;

function toHttps(url) {
  if (!url || typeof url !== "string") return null;
  return url.replace(/^http:\/\//i, "https://");
}

function extractXboxProfile(raw, fallbackGt) {
  if (!raw || typeof raw !== "object") return null;
  // OpenXBL v2 sometimes wraps responses in { code, content: { ... } }
  const data = raw.content && typeof raw.content === "object" ? raw.content : raw;

  // Format 1: { profileUsers: [{ id, settings: [{ id, value }] }] }
  const pu = data.profileUsers?.[0];
  if (pu?.id) {
    const settings = Array.isArray(pu.settings) ? pu.settings : [];
    const get = (k) => settings.find((s) => s.id === k)?.value;
    return {
      xuid: String(pu.id),
      gamertag: get("Gamertag") || get("ModernGamertag") || fallbackGt,
      avatar: toHttps(get("GameDisplayPicRaw")),
    };
  }

  // Format 2: { people: [{ xuid, gamertag, modernGamertag, displayPicRaw }] }
  const person = data.people?.[0] ?? (data.xuid ? data : null);
  if (person?.xuid) {
    return {
      xuid: String(person.xuid),
      gamertag: person.gamertag || person.modernGamertag || fallbackGt,
      avatar: toHttps(person.displayPicRaw),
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
      let lastStatus = null;
      let lastDetail = "";

      for (const candidate of variants) {
        const enc = encodeURIComponent(candidate);
        for (const url of [
          `${XBL_BASE}/search/${enc}`,
          `${XBL_BASE}/friends/search/${enc}`,
          `${XBL_BASE}/friends/search?gt=${enc}`,
        ]) {
          try {
            const r = await fetch(url, { headers });
            lastStatus = r.status;
            if (r.status === 401 || r.status === 403) {
              authFailed = true;
              continue;
            }
            const text = await r.text();
            if (!r.ok) {
              lastDetail = text.slice(0, 120);
              continue;
            }
            const data = JSON.parse(text);
            const parsed = extractXboxProfile(data, gt);
            if (parsed) {
              profile = parsed;
              break;
            }
            const inner = data?.content && typeof data.content === "object" ? data.content : data;
            lastDetail = `Unexpected shape: ${Object.keys(inner ?? {}).join(",")}`;
          } catch (e) {
            lastDetail = e.message || "fetch error";
          }
        }
        if (profile) break;
      }

      if (!profile) {
        console.warn("Xbox profile lookup failed:", { gt, authFailed, lastStatus, lastDetail });
        if (authFailed) {
          return res.status(502).json({ error: "OpenXBL rejected the API key (401/403). Double-check XBL_API_KEY in Vercel." });
        }
        return res.status(404).json({
          error: `Xbox Gamertag not found (OpenXBL ${lastStatus ?? "error"}: ${lastDetail || "no match"}).`,
        });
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
        `${XBL_BASE}/player/titleHistory/${id}`,
        `${XBL_BASE}/achievements/player/${id}`,
      ]) {
        const r = await fetch(url, { headers });
        if (!r.ok) continue;
        const raw = await r.json().catch(() => null);
        const data = raw?.content && typeof raw.content === "object" ? raw.content : raw;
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

      const validTitles = titles.filter(
        (t) => t?.name && (!t.type || t.type === "Game") && !NON_GAME_RE.test(t.name)
      );

      // Batch-fetch MinutesPlayed via /v2/player/stats (chunks of 50 titles)
      const hoursByTitleId = new Map();
      const titleIds = [...new Set(validTitles.map((t) => String(t.titleId ?? "")).filter(Boolean))];
      for (let i = 0; i < titleIds.length; i += 50) {
        const chunk = titleIds.slice(i, i + 50);
        try {
          const sr = await fetch(`${XBL_BASE}/player/stats`, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              xuids: [id],
              stats: chunk.map((titleId) => ({ name: "MinutesPlayed", titleId })),
            }),
          });
          if (!sr.ok) continue;
          const sraw = await sr.json().catch(() => null);
          const sdata = sraw?.content && typeof sraw.content === "object" ? sraw.content : sraw;
          const collections = sdata?.statlistscollection ?? [];
          for (const col of collections) {
            for (const st of col?.stats ?? []) {
              const tid = String(st?.titleid ?? st?.titleId ?? "");
              const mins = Number(st?.value ?? 0);
              if (tid && Number.isFinite(mins) && mins > 0) {
                hoursByTitleId.set(tid, Math.round(mins / 60));
              }
            }
          }
        } catch { /* ignore stats chunk failure */ }
      }

      const games = validTitles
        .map((t) => {
          const tid = String(t.titleId ?? "");
          const productId = t.detail?.productId || t.productId || null;
          const storeUrl = productId
            ? `https://www.xbox.com/en-US/games/store/-/${encodeURIComponent(productId)}`
            : null;
          const rawLastPlayed = t.titleHistory?.lastTimePlayed || t.lastTimePlayed || null;
          let lastPlayed = null;
          if (rawLastPlayed) {
            const d = new Date(rawLastPlayed);
            if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() > 2000) {
              lastPlayed = d.toISOString();
            }
          }
          return {
            id: tid,
            name: t.name,
            hours: hoursByTitleId.get(tid) ?? 0,
            background: toHttps(t.displayImage),
            storeUrl,
            lastPlayed,
          };
        })
        .sort((a, b) => b.hours - a.hours);

      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.status(200).json({ games });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    console.error("Xbox proxy error:", err);
    return res.status(500).json({ error: "Failed to fetch Xbox data." });
  }
}
