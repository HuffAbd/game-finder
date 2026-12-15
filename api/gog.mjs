// api/gog.mjs — Vercel Serverless Function (GOG public profile library proxy)

import { applySecurity } from "./_security.mjs";

const GOG_USER_RE = /^[a-zA-Z0-9_.-]{2,64}$/;
const MAX_PAGES = 5;
const NON_GAME_RE = /\b(digital goodies|goodie pack|soundtrack|original score|ost|art\s?book|wallpapers?|bonus content|dedicated server|public test|test server|benchmark|mod tools|sdk)\b/i;

export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "GET, OPTIONS", rateLimit: 30, windowMs: 60_000 })) {
    return;
  }
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const username = String(req.query.username ?? "").trim();
  if (!username || !GOG_USER_RE.test(username)) {
    return res.status(400).json({ error: "Invalid or missing GOG username" });
  }

  try {
    const firstUrl = `https://www.gog.com/u/${encodeURIComponent(username)}/games/stats?sort=recent_playtime&order=desc&page=1`;
    const firstRes = await fetch(firstUrl, {
      headers: { Accept: "application/json", "User-Agent": "GameFinder/1.0" },
    });

    if (firstRes.status === 404 || firstRes.status === 403) {
      return res.status(404).json({
        error: "GOG profile not found or game list is private. Set your GOG profile & games to Public.",
      });
    }
    if (!firstRes.ok) {
      return res.status(firstRes.status).json({ error: `GOG HTTP ${firstRes.status}` });
    }

    const firstData = await firstRes.json();
    const totalPages = Math.min(Number(firstData?.pages ?? 1), MAX_PAGES);
    const items = [...(firstData?._embedded?.items ?? [])];

    if (totalPages > 1) {
      const rest = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map(async (page) => {
          try {
            const r = await fetch(
              `https://www.gog.com/u/${encodeURIComponent(username)}/games/stats?sort=recent_playtime&order=desc&page=${page}`,
              { headers: { Accept: "application/json", "User-Agent": "GameFinder/1.0" } }
            );
            if (!r.ok) return [];
            const d = await r.json();
            return d?._embedded?.items ?? [];
          } catch {
            return [];
          }
        })
      );
      for (const pageItems of rest) items.push(...pageItems);
    }

    const games = items
      .map((entry) => {
        const g = entry?.game ?? {};
        const statsValues = Object.values(entry?.stats ?? {});
        const playMinutes = Number(statsValues[0]?.playtime ?? 0);
        const lastSession = statsValues[0]?.lastSession ?? null;
        const rawImg = g.image ? (g.image.startsWith("http") ? g.image : `https:${g.image}`) : null;
        const background = rawImg
          ? (/\.(jpe?g|png|webp)(\?|$)/i.test(rawImg) ? rawImg : `${rawImg}_product_card_v2_mobile_slider_639.jpg`)
          : null;
        const storeUrl = g.url
          ? (g.url.startsWith("http") ? g.url : `https://www.gog.com${g.url.startsWith("/") ? "" : "/"}${g.url}`)
          : null;
        return {
          id: String(g.id ?? ""),
          name: g.title ?? "",
          hours: Math.round(playMinutes / 60),
          background,
          storeUrl,
          lastPlayed: lastSession ? new Date(lastSession).toISOString() : null,
        };
      })
      .filter((g) => g.name && !NON_GAME_RE.test(g.name))
      .sort((a, b) => b.hours - a.hours);

    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json({ profile: { username }, games });
  } catch (err) {
    console.error("GOG proxy error:", err);
    return res.status(500).json({ error: "Failed to fetch GOG library." });
  }
}
