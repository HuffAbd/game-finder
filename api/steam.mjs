// api/steam.mjs — Vercel Serverless Function

import { saveUser, saveLibrary, savePreferences, getFullState } from './db.mjs';
import { applySecurity } from './_security.mjs';

const STEAM_API   = "https://api.steampowered.com";
const STEAM_STORE = "https://store.steampowered.com/api";
const STEAM_KEY   = process.env.STEAM_API; // Steam Web API key from environment variables

const STEAM_ID_RE = /^\d{17}$/;
const APP_ID_RE   = /^\d{1,10}$/;
const VANITY_RE   = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_LIBRARY_ITEMS = 2000;

const steamHeaderUrl = (appid) =>
  `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;

const toSlugList = (items = []) =>
  items.map((item) => item.description.toLowerCase().replace(/\s+/g, "-"));

function parseSteamApp(appid, app, includeExtended = false) {
  if (!app?.success || !app?.data) return { found: false };
  const d = app.data;
  const base = {
    found: true,
    name: d.name,
    type: d.type, // "game" | "tool" | "dlc" | "demo" etc
    genres: toSlugList(d.genres),
    categories: toSlugList(d.categories),
    background: d.header_image || steamHeaderUrl(appid),
  };
  if (!includeExtended) return base;
  return {
    ...base,
    appid: d.steam_appid,
    description: d.short_description ?? "",
    releaseDate: d.release_date?.date ?? "",
    developers: d.developers ?? [],
    isFree: d.is_free ?? false,
  };
}


export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "GET, POST, OPTIONS", rateLimit: 60, windowMs: 60_000 })) {
    return;
  }

  const { action, steamid, vanity, appid } = req.query;

  try {

    // ── Resolve vanity URL → steamid ─────────────────────────────────────────
    if (action === "resolve") {
      if (!STEAM_KEY) return res.status(500).json({ error: "STEAM_API is not configured" });
      if (!vanity || !VANITY_RE.test(String(vanity))) {
        return res.status(400).json({ error: "Invalid or missing vanity param" });
      }
      const data = await fetchJSON(
        `${STEAM_API}/ISteamUser/ResolveVanityURL/v1/?key=${STEAM_KEY}&vanityurl=${encodeURIComponent(vanity)}`
      );
      if (data.response.success !== 1)
        return res.status(404).json({ error: "Steam user not found." });
      return res.status(200).json({ steamid: data.response.steamid });
    }

    // ── Get owned games (+ recently played Family Shared games) ──────────────
    if (action === "games") {
      if (!STEAM_KEY) return res.status(500).json({ error: "STEAM_API is not configured" });
      if (!steamid || !STEAM_ID_RE.test(String(steamid))) {
        return res.status(400).json({ error: "Invalid or missing steamid param" });
      }
      const [ownedRes, recentRes] = await Promise.all([
        fetchJSON(
          `${STEAM_API}/IPlayerService/GetOwnedGames/v1/?key=${STEAM_KEY}&steamid=${steamid}` +
          `&include_appinfo=true&include_played_free_games=true&format=json`
        ),
        fetchJSON(
          `${STEAM_API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${STEAM_KEY}&steamid=${steamid}&format=json`
        ).catch(() => ({ response: { games: [] } })),
      ]);

      const byAppId = new Map();
      for (const g of ownedRes.response?.games ?? []) {
        byAppId.set(g.appid, g);
      }
      // Merge recently played games (includes Family Shared titles played in the last 2 weeks)
      for (const g of recentRes.response?.games ?? []) {
        if (!byAppId.has(g.appid)) {
          byAppId.set(g.appid, g);
        }
      }

      const games = [...byAppId.values()];
      if (!games.length) return res.status(200).json({ games: [], private: true });

      const cleaned = games
        .map((g) => ({
          appid: g.appid,
          name: g.name,
          playtime_forever: g.playtime_forever ?? 0,
          img_icon_url: steamHeaderUrl(g.appid),
        }))
        .sort((a, b) => b.playtime_forever - a.playtime_forever);

      return res.status(200).json({ games: cleaned });
    }

    // ── Get app details (genres, tags, type) from Steam Store ────────────────
    if (action === "appdetails") {
      if (!appid || !APP_ID_RE.test(String(appid))) {
        return res.status(400).json({ error: "Invalid or missing appid param" });
      }

      const data = await fetchJSON(
        `${STEAM_STORE}/appdetails?appids=${appid}&filters=basic,genres,categories`
      );
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json(parseSteamApp(appid, data?.[appid], true));
    }

    // ── Batch app details for multiple appids ─────────────────────────────────
    if (action === "batchdetails") {
      const { appids } = req.query;
      if (!appids) return res.status(400).json({ error: "Missing appids param" });

      const idList = String(appids)
        .split(",")
        .map((id) => id.trim())
        .filter((id) => APP_ID_RE.test(id))
        .slice(0, 20);
      if (!idList.length) return res.status(400).json({ error: "No valid appids provided" });
      const results = {};

      await Promise.all(
        idList.map(async (id) => {
          try {
            const data = await fetchJSON(
              `${STEAM_STORE}/appdetails?appids=${id}&filters=basic,genres,categories`
            );
            results[id] = parseSteamApp(id, data?.[id], false);
          } catch {
            results[id] = { found: false };
          }
        })
      );

      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json({ results });
    }

    // ── Search Steam Store by title → appid + image ──────────────────────────
    if (action === "storesearch") {
      const term = String(req.query.term ?? "").trim().slice(0, 100);
      if (!term) return res.status(400).json({ error: "Missing term param" });

      const data = await fetchJSON(
        `${STEAM_STORE}/storesearch/?term=${encodeURIComponent(term)}&l=english&cc=US`
      );
      const items = (data?.items ?? [])
        .filter((item) => !item.type || item.type === "app")
        .slice(0, 10)
        .map((item) => ({
          appid: item.id,
          name: item.name,
          tiny_image: item.tiny_image,
        }));
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json({ items });
    }

    // ── Get player profile ────────────────────────────────────────────────────
    if (action === "profile") {
      if (!STEAM_KEY) return res.status(500).json({ error: "STEAM_API is not configured" });
      if (!steamid || !STEAM_ID_RE.test(String(steamid))) {
        return res.status(400).json({ error: "Invalid or missing steamid param" });
      }
      const data = await fetchJSON(
        `${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/?key=${STEAM_KEY}&steamids=${steamid}`
      );
      const player = data.response?.players?.[0];
      if (!player) return res.status(404).json({ error: "Player not found." });
      return res.status(200).json({
        steamid: player.steamid,
        name: player.personaname,
        avatar: player.avatarmedium,
        profileUrl: player.profileurl,
      });
    }

    // ── Save full state to Turso ──────────────────────────────────────────────
    if (action === "savestate") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
      const { steamId, library, preferences, profile } = req.body ?? {};
      if (!steamId || !STEAM_ID_RE.test(String(steamId))) {
        return res.status(400).json({ error: "Invalid or missing steamId" });
      }
      if (Array.isArray(library) && library.length > MAX_LIBRARY_ITEMS) {
        return res.status(413).json({ error: "Library exceeds maximum allowed size" });
      }
      if (profile && typeof profile === "object") await saveUser({ ...profile, steamid: String(steamId) });
      if (Array.isArray(library)) await saveLibrary(String(steamId), library);
      if (preferences && typeof preferences === "object") await savePreferences(String(steamId), preferences);
      return res.status(200).json({ success: true });
    }

    // ── Load full state from Turso ────────────────────────────────────────────
    if (action === "getstate") {
      const { steamId } = req.query;
      if (!steamId || !STEAM_ID_RE.test(String(steamId))) {
        return res.status(400).json({ error: "Invalid or missing steamId" });
      }
      return res.status(200).json(await getFullState(String(steamId)));
    }

    return res.status(400).json({ error: "Unknown action" });

  } catch (err) {
    console.error("Steam proxy error:", err);
    return res.status(500).json({ error: "Internal proxy error." });
  }
}

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Upstream HTTP ${r.status}`);
  return r.json();
}
