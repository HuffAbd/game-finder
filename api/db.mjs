// api/db.mjs — Turso (cloud SQLite) persistence layer

import { createClient } from '@libsql/client';

let db = null;
let initPromise = null;

async function getDb() {
  if (!db) {
    db = createClient({
      url:       process.env.TURSO_URL,
      authToken: process.env.TURSO_TOKEN,
    });
  }
  if (!initPromise) {
    initPromise = db.executeMultiple(`
      CREATE TABLE IF NOT EXISTS library (
        id            TEXT PRIMARY KEY,
        user_steam_id TEXT,
        rawg_id       TEXT,
        title         TEXT NOT NULL,
        background    TEXT,
        genres        TEXT,
        hours         INTEGER DEFAULT 0,
        rating        INTEGER DEFAULT 0,
        source        TEXT,
        appid         INTEGER,
        is_non_game   INTEGER DEFAULT 0,
        store_url     TEXT,
        last_played   TEXT,
        created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS preferences (
        id            INTEGER PRIMARY KEY,
        user_steam_id TEXT,
        genre_slugs   TEXT,
        play_styles   TEXT,
        platforms     TEXT,
        dismissed     TEXT,
        subgenres     TEXT,
        vibes         TEXT,
        updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS account_profiles (
        user_id         TEXT PRIMARY KEY,
        steam_profile   TEXT,
        linked_profiles TEXT,
        updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_library_user ON library(user_steam_id);
      CREATE INDEX IF NOT EXISTS idx_preferences_user ON preferences(user_steam_id);
    `).then(async () => {
      // Safe migrations for existing databases
      for (const col of ['platforms', 'dismissed', 'subgenres', 'vibes']) {
        try {
          await db.execute(`ALTER TABLE preferences ADD COLUMN ${col} TEXT`);
        } catch { /* column already exists */ }
      }
      for (const col of ['store_url', 'last_played']) {
        try {
          await db.execute(`ALTER TABLE library ADD COLUMN ${col} TEXT`);
        } catch { /* column already exists */ }
      }
      try {
        await db.execute('ALTER TABLE account_profiles ADD COLUMN linked_profiles TEXT');
      } catch { /* column already exists */ }
    }).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return db;
}

function safeJsonParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function canonicalTitle(title) {
  return String(title ?? "")
    .replace(/[®™©]/g, "")
    .toLowerCase()
    .replace(/[:\-–—]/g, " ")
    .replace(/\b(enhanced|definitive|remastered|complete|special|anniversary|collector'?s|ultimate|deluxe|standard|legacy|redux|goty|game of the year|director'?s cut|hd)(\s+edition)?\b/g, "")
    .replace(/\bedition\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function mergeGameEntries(a, b) {
  // Prefer the entry with more playtime/rating, or the newer edition title if tied
  const editionRe = /\b(enhanced|definitive|remastered|director'?s cut|complete|special|anniversary)\b/i;
  const pickB =
    (b.hours ?? 0) > (a.hours ?? 0) ||
    ((b.hours ?? 0) === (a.hours ?? 0) && (b.rating ?? 0) > (a.rating ?? 0)) ||
    ((b.hours ?? 0) === (a.hours ?? 0) && (b.rating ?? 0) === (a.rating ?? 0) && editionRe.test(b.title) && !editionRe.test(a.title));
  const primary = pickB ? b : a;
  const secondary = pickB ? a : b;
  return {
    ...secondary,
    ...primary,
    rating: Math.max(a.rating ?? 0, b.rating ?? 0),
    hours: Math.max(a.hours ?? 0, b.hours ?? 0),
    genres: (primary.genres?.length ?? 0) >= (secondary.genres?.length ?? 0)
      ? (primary.genres ?? [])
      : (secondary.genres ?? []),
    background: primary.background || secondary.background || null,
    rawgId: primary.rawgId || secondary.rawgId || null,
    appid: primary.appid ?? secondary.appid ?? null,
    isNonGame: Boolean(primary.isNonGame && secondary.isNonGame),
  };
}

export async function saveLibrary(steamId, libraryArray) {
  const client = await getDb();
  // Deduplicate per-platform by canonical title (merges edition variants & multi-account dupes on the same platform,
  // while keeping the same game on different platforms like Steam vs Xbox separate)
  const byKey = new Map();
  for (const g of libraryArray) {
    if (!g?.title) continue;
    const key = `${g.source || "manual"}:${canonicalTitle(g.title)}`;
    const existing = byKey.get(key);
    byKey.set(key, existing ? mergeGameEntries(existing, g) : g);
  }
  const uniqueGames = [...byKey.values()];

  // Replace this user's library atomically in a single write transaction so
  // removed games are deleted and any legacy duplicate rows are cleaned up.
  const statements = [
    {
      sql: 'DELETE FROM library WHERE user_steam_id = ?',
      args: [steamId],
    },
    ...uniqueGames.map((g) => {
      const stableId = `${steamId}:${g.source || "manual"}:${g.appid ?? g.rawgId ?? canonicalTitle(g.title)}`;
      return {
        sql: `
          INSERT INTO library (id, user_steam_id, rawg_id, title, background, genres, hours, rating, source, appid, is_non_game, store_url, last_played)
          VALUES (:id, :user_steam_id, :rawg_id, :title, :background, :genres, :hours, :rating, :source, :appid, :is_non_game, :store_url, :last_played)
          ON CONFLICT(id) DO UPDATE SET
            rawg_id     = excluded.rawg_id,
            title       = excluded.title,
            background  = excluded.background,
            genres      = excluded.genres,
            hours       = excluded.hours,
            rating      = excluded.rating,
            source      = excluded.source,
            appid       = excluded.appid,
            is_non_game = excluded.is_non_game,
            store_url   = excluded.store_url,
            last_played = excluded.last_played
        `,
        args: {
          id:            stableId,
          user_steam_id: steamId,
          rawg_id:       g.rawgId ?? null,
          title:         g.title,
          background:    g.background ?? null,
          genres:        JSON.stringify(g.genres ?? []),
          hours:         g.hours ?? 0,
          rating:        g.rating ?? 0,
          source:        g.source ?? null,
          appid:         g.appid ?? null,
          is_non_game:   g.isNonGame ? 1 : 0,
          store_url:     (typeof g.storeUrl === 'string' && /^https:\/\//i.test(g.storeUrl)) ? g.storeUrl : null,
          last_played:   g.lastPlayed ?? null,
        },
      };
    }),
  ];

  await client.batch(statements, 'write');
}

export async function savePreferences(steamId, preferences) {
  const client = await getDb();
  const result = await client.execute({
    sql:  'SELECT id FROM preferences WHERE user_steam_id = ?',
    args: [steamId],
  });

  if (result.rows.length > 0) {
    await client.execute({
      sql: `
        UPDATE preferences
        SET genre_slugs = ?, play_styles = ?, platforms = ?, dismissed = ?, subgenres = ?, vibes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE user_steam_id = ?
      `,
      args: [
        JSON.stringify(preferences.genreSlugs ?? []),
        JSON.stringify(preferences.playStyles  ?? []),
        JSON.stringify(preferences.platforms   ?? []),
        JSON.stringify(preferences.dismissed   ?? []),
        JSON.stringify(preferences.subgenres   ?? []),
        JSON.stringify(preferences.vibes       ?? []),
        steamId,
      ],
    });
  } else {
    await client.execute({
      sql:  'INSERT INTO preferences (user_steam_id, genre_slugs, play_styles, platforms, dismissed, subgenres, vibes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: [
        steamId,
        JSON.stringify(preferences.genreSlugs ?? []),
        JSON.stringify(preferences.playStyles  ?? []),
        JSON.stringify(preferences.platforms   ?? []),
        JSON.stringify(preferences.dismissed   ?? []),
        JSON.stringify(preferences.subgenres   ?? []),
        JSON.stringify(preferences.vibes       ?? []),
      ],
    });
  }
}

function normalizeBackground(url, appid) {
  if (url && !url.includes('media.steampowered.com/steamapp/')) return url;
  return appid ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg` : null;
}

export async function saveAccountProfile(userId, steamProfile, linkedProfiles = {}) {
  const client = await getDb();
  await client.execute({
    sql: `
      INSERT INTO account_profiles (user_id, steam_profile, linked_profiles, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        steam_profile   = excluded.steam_profile,
        linked_profiles = excluded.linked_profiles,
        updated_at      = CURRENT_TIMESTAMP
    `,
    args: [
      userId,
      steamProfile ? JSON.stringify(steamProfile) : null,
      JSON.stringify(linkedProfiles ?? {}),
    ],
  });
}

export async function getAccountProfile(userId) {
  const client = await getDb();
  const res = await client.execute({
    sql: 'SELECT steam_profile, linked_profiles FROM account_profiles WHERE user_id = ?',
    args: [userId],
  });
  const row = res.rows[0];
  const rawSteam = safeJsonParse(row?.steam_profile, null);
  const linked = safeJsonParse(row?.linked_profiles, {});
  const toList = (val) => (Array.isArray(val) ? val : val ? [val] : []);
  return {
    steamProfiles: toList(linked?.steam ?? rawSteam),
    gogProfiles: toList(linked?.gog),
    xboxProfiles: toList(linked?.xbox),
  };
}

export async function getFullState(steamId) {
  const client = await getDb();
  const [libraryRes, prefRes] = await Promise.all([
    client.execute({ sql: 'SELECT * FROM library WHERE user_steam_id = ? ORDER BY created_at', args: [steamId] }),
    client.execute({ sql: 'SELECT * FROM preferences WHERE user_steam_id = ?',                 args: [steamId] }),
  ]);

  // Deduplicate per-platform by canonical title (keeps Steam vs Xbox separate)
  const libraryByKey = new Map();
  for (const g of libraryRes.rows) {
    const item = {
      id:         g.id,
      rawgId:     g.rawg_id,
      title:      g.title,
      background: normalizeBackground(g.background, g.appid),
      genres:     safeJsonParse(g.genres, []),
      hours:      g.hours,
      rating:     g.rating,
      source:     g.source,
      appid:      g.appid,
      isNonGame:  g.is_non_game === 1,
      storeUrl:   g.store_url ?? null,
      lastPlayed: g.last_played ?? null,
    };
    const key = `${item.source || "manual"}:${canonicalTitle(item.title)}`;
    const prev = libraryByKey.get(key);
    libraryByKey.set(key, prev ? mergeGameEntries(prev, item) : item);
  }
  const library = [...libraryByKey.values()];

  const prefRow = prefRes.rows[0];
  const preferences = prefRow
    ? {
        genreSlugs: safeJsonParse(prefRow.genre_slugs, []),
        playStyles: safeJsonParse(prefRow.play_styles, []),
        platforms:  safeJsonParse(prefRow.platforms,   []),
        dismissed:  safeJsonParse(prefRow.dismissed,   []),
        subgenres:  safeJsonParse(prefRow.subgenres,   []),
        vibes:      safeJsonParse(prefRow.vibes,       []),
      }
    : { genreSlugs: [], playStyles: [], platforms: [], dismissed: [], subgenres: [], vibes: [] };

  return { library, preferences };
}
