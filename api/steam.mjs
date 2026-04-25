// api/steam.mjs — Vercel Serverless Function

import { saveUser, saveLibrary, savePreferences, getFullState } from './db.mjs';

const STEAM_API   = "https://api.steampowered.com";
const STEAM_STORE = "https://store.steampowered.com/api";
const STEAM_KEY   = process.env.STEAM_API; // Your Steam Web API key from environment variables
v

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const { action, steamid, vanity, appid } = req.query;

  try {

    // ── Resolve vanity URL → steamid ─────────────────────────────────────────
    if (action === "resolve") {
      if (!vanity) return res.status(400).json({ error: "Missing vanity param" });
      const data = await fetchJSON(
        `${STEAM_API}/ISteamUser/ResolveVanityURL/v1/?key=${STEAM_KEY}&vanityurl=${encodeURIComponent(vanity)}`
      );
      if (data.response.success !== 1)
        return res.status(404).json({ error: "Steam user not found." });
      return res.status(200).json({ steamid: data.response.steamid });
    }

    // ── Get owned games ───────────────────────────────────────────────────────
    if (action === "games") {
      if (!steamid) return res.status(400).json({ error: "Missing steamid param" });
      const data = await fetchJSON(
        `${STEAM_API}/IPlayerService/GetOwnedGames/v1/?key=${STEAM_KEY}&steamid=${steamid}` +
        `&include_appinfo=true&include_played_free_games=true&format=json`
      );
      const games = data.response?.games ?? [];
      if (!games.length) return res.status(200).json({ games: [], private: true });

      const cleaned = games
        .map((g) => ({
          appid: g.appid,
          name: g.name,
          playtime_forever: g.playtime_forever ?? 0,
          img_icon_url: `https://media.steampowered.com/steamapp/${g.appid}/header.jpg`,
        }))
        .sort((a, b) => b.playtime_forever - a.playtime_forever);

      return res.status(200).json({ games: cleaned });
    }

    // ── Get app details (genres, tags, type) from Steam Store ────────────────
    // This is the key new action — gets accurate metadata for ANY Steam appID
    // including tools, mods, early access, and games RAWG doesn't know about
    if (action === "appdetails") {
      if (!appid) return res.status(400).json({ error: "Missing appid param" });

      const data = await fetchJSON(
        `${STEAM_STORE}/appdetails?appids=${appid}&filters=basic,genres,categories`
      );

      const app = data?.[appid];
      if (!app?.success || !app?.data) {
        return res.status(200).json({ found: false });
      }

      const d = app.data;

      // Map Steam genres to slug-like strings
      const genres = (d.genres ?? []).map((g) =>
        g.description.toLowerCase().replace(/\s+/g, "-")
      );

      // Steam categories (multiplayer, co-op, etc)
      const categories = (d.categories ?? []).map((c) =>
        c.description.toLowerCase().replace(/\s+/g, "-")
      );

      return res.status(200).json({
        found: true,
        appid: d.steam_appid,
        name: d.name,
        type: d.type,             // "game" | "tool" | "dlc" | "demo" etc
        genres,
        categories,
        background: `https://media.steampowered.com/steamapp/${appid}/header.jpg`,
        description: d.short_description ?? "",
        releaseDate: d.release_date?.date ?? "",
        developers: d.developers ?? [],
        isFree: d.is_free ?? false,
      });
    }

    // ── Batch app details for multiple appids ─────────────────────────────────
    // Accepts comma-separated appids, returns metadata for each
    if (action === "batchdetails") {
      const { appids } = req.query;
      if (!appids) return res.status(400).json({ error: "Missing appids param" });

      const idList = appids.split(",").slice(0, 20); // cap at 20 per request
      const results = {};

      // Steam Store API only supports one appid at a time, so we fetch in parallel
      await Promise.all(
        idList.map(async (id) => {
          try {
            const data = await fetchJSON(
              `${STEAM_STORE}/appdetails?appids=${id}&filters=basic,genres,categories`
            );
            const app = data?.[id];
            if (app?.success && app?.data) {
              const d = app.data;
              results[id] = {
                found: true,
                name: d.name,
                type: d.type,
                genres: (d.genres ?? []).map((g) =>
                  g.description.toLowerCase().replace(/\s+/g, "-")
                ),
                categories: (d.categories ?? []).map((c) =>
                  c.description.toLowerCase().replace(/\s+/g, "-")
                ),
                background: `https://media.steampowered.com/steamapp/${id}/header.jpg`,
              };
            } else {
              results[id] = { found: false };
            }
          } catch {
            results[id] = { found: false };
          }
        })
      );

      return res.status(200).json({ results });
    }

    // ── Get player profile ────────────────────────────────────────────────────
    if (action === "profile") {
      if (!steamid) return res.status(400).json({ error: "Missing steamid param" });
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

    // ── Save full state to SQLite ─────────────────────────────────────────────
    if (action === "savestate") {
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
      const { steamId, library, preferences, profile } = req.body ?? {};
      if (!steamId) return res.status(400).json({ error: "Missing steamId" });
      if (profile) await saveUser(profile);
      if (Array.isArray(library)) await saveLibrary(steamId, library);
      if (preferences) await savePreferences(steamId, preferences);
      return res.status(200).json({ success: true });
    }

    // ── Load full state from Turso ────────────────────────────────────────────
    if (action === "getstate") {
      const { steamId } = req.query;
      if (!steamId) return res.status(400).json({ error: "Missing steamId" });
      return res.status(200).json(await getFullState(steamId));
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });

  } catch (err) {
    console.error("Steam proxy error:", err);
    return res.status(500).json({ error: err.message || "Internal proxy error." });
  }
}

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Upstream HTTP ${r.status}`);
  return r.json();
}
