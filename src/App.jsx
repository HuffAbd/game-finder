import { useEffect, useMemo, useState, useRef } from "react";

const steamHeaderUrl = (appid) =>
  `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;

function buildImageCandidates(src, appid, fallbackSrc) {
  const candidates = [];
  const push = (url) => {
    if (url && !url.includes("media.steampowered.com/steamapp/") && !candidates.includes(url)) {
      candidates.push(url);
    }
  };
  push(src);
  if (appid) {
    push(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`);
    push(`https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`);
    push(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/capsule_231x87.jpg`);
  }
  push(fallbackSrc);
  return candidates;
}

// resilient game artwork component: cycles through Steam CDN + RAWG fallbacks before showing placeholder
function GameImage({ src, appid, fallbackSrc, alt, className, placeholderClassName }) {
  const candidates = useMemo(
    () => buildImageCandidates(src, appid, fallbackSrc),
    [src, appid, fallbackSrc]
  );
  const [idx, setIdx] = useState(0);
  const candidateKey = candidates.join("|");
  const [prevKey, setPrevKey] = useState(candidateKey);
  if (prevKey !== candidateKey) {
    setPrevKey(candidateKey);
    setIdx(0);
  }

  const currentSrc = candidates[idx];
  if (!currentSrc) {
    return <div className={placeholderClassName}>🎮</div>;
  }
  return (
    <img
      src={currentSrc}
      alt={alt}
      loading="lazy"
      onError={() => setIdx((i) => i + 1)}
      className={className}
    />
  );
}

// rawg — game search, genres, cover art (proxied through /api/rawg)
async function rawgFetch(path, params = {}) {
  const url = new URL("/api/rawg", window.location.origin);
  url.searchParams.set("path", path);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url.toString());
  if (!r.ok) throw new Error(`RAWG ${r.status}`);
  return r.json();
}

async function fetchGenres() {
  const d = await rawgFetch("/genres", { page_size: 20 });
  return d.results;
}

function cleanSearchTitle(title) {
  return String(title ?? "").replace(/[®™©]/g, "").replace(/\s+/g, " ").trim();
}

function canonicalTitle(title) {
  return cleanSearchTitle(title)
    .toLowerCase()
    .replace(/[:\-–—]/g, " ")
    .replace(/\b(enhanced|definitive|remastered|complete|special|anniversary|collector'?s|ultimate|deluxe|standard|legacy|redux|goty|game of the year|director'?s cut|hd)(\s+edition)?\b/g, "")
    .replace(/\bedition\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function mergeGameEntries(a, b) {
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

function dedupeLibrary(items) {
  const byTitle = new Map();
  for (const g of items) {
    if (!g?.title) continue;
    const key = canonicalTitle(g.title);
    const existing = byTitle.get(key);
    byTitle.set(key, existing ? mergeGameEntries(existing, g) : g);
  }
  return [...byTitle.values()];
}

async function rawgSearchOne(title) {
  const cleaned = cleanSearchTitle(title);
  if (!cleaned) return null;
  try {
    const d1 = await rawgFetch("/games", { search: cleaned, page_size: 1, search_exact: true });
    if (d1.results?.[0]) return d1.results[0];
    const d2 = await rawgFetch("/games", { search: cleaned, page_size: 1 });
    return d2.results?.[0] ?? null;
  } catch { return null; }
}

async function searchGames(query) {
  return rawgFetch("/games", { search: query, page_size: 8 });
}

// look up the steam appid for a rawg game via its stores endpoint
async function getSteamAppid(rawgId) {
  try {
    const d = await rawgFetch(`/games/${rawgId}/stores`);
    const steamEntry = d.results?.find((s) => s.store_id === 1);
    const match = steamEntry?.url?.match(/\/app\/(\d+)/);
    return match ? match[1] : null;
  } catch { return null; }
}

// how closely do two game titles match — 1.0 is identical, 0.0 is nothing in common
function fuzzyScore(a, b) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/ +/g, " ").trim();
  const na = norm(a), nb = norm(b);
  if (na === nb) return 1.0;
  if (na.includes(nb) || nb.includes(na)) return 0.9;
  const wa = new Set(na.split(" ")), wb = new Set(nb.split(" "));
  const intersection = [...wa].filter((w) => wb.has(w)).length;
  const union = new Set([...wa, ...wb]).size;
  return union === 0 ? 0 : intersection / union;
}

// look up a game directly on Steam Store to get its real appid even if RAWG misses it
async function steamSearchOne(title) {
  const cleaned = cleanSearchTitle(title);
  if (!cleaned) return null;
  const targetCanon = canonicalTitle(cleaned);
  try {
    const data = await steamProxy({ action: "storesearch", term: cleaned });
    const items = data.items ?? [];
    if (!items.length) return null;
    // pick the closest title match (preferring exact canonical match)
    let best = null;
    let bestScore = 0;
    for (const item of items) {
      const itemClean = cleanSearchTitle(item.name);
      const score = canonicalTitle(itemClean) === targetCanon ? 1.0 : fuzzyScore(cleaned, itemClean);
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return bestScore >= 0.6 ? best : null;
  } catch { return null; }
}

// batch-fetch steam metadata (20 appids per request) and fall back to rawg only when needed
async function fetchSteamBatchDetails(appids) {
  const results = {};
  for (let i = 0; i < appids.length; i += 20) {
    const chunk = appids.slice(i, i + 20);
    try {
      const data = await steamProxy({ action: "batchdetails", appids: chunk.join(",") });
      Object.assign(results, data.results ?? {});
    } catch { /* ignore chunk error */ }
  }
  return results;
}

async function rawgFallback(title) {
  try {
    const g = await rawgSearchOne(title);
    if (g && fuzzyScore(title, g.name) >= 0.6) return g;
  } catch { /* ignore */ }
  return null;
}



// gemini — prompt building + api call (proxied through /api/gemini)
async function askGemini(prompt) {
  const r = await fetch("/api/gemini", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error(err?.error || `Gemini ${r.status}`);
  }
  const data = await r.json();
  return data.text ?? "";
}

// turns the library into the text block we send to gemini
function buildRecommendationPrompt(library, preferences) {
  const rated = library
    .filter((g) => g.rating > 0 && !g.isNonGame)
    .sort((a, b) => b.rating - a.rating);

  const unrated = library
    .filter((g) => g.rating === 0 && g.hours > 0 && !g.isNonGame)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 10);

  const libraryTitles = new Set(library.map((g) => g.title.toLowerCase()));

  const ratedLines = rated.map((g) =>
    `- "${g.title}" — ${g.rating}/5 stars, ${g.hours}h played, genres: ${g.genres.join(", ") || "unknown"}`
  ).join("\n");

  const unratedLines = unrated.map((g) =>
    `- "${g.title}" — ${g.hours}h played (unrated), genres: ${g.genres.join(", ") || "unknown"}`
  ).join("\n");

  const prefGenres = preferences.genreSlugs.length
    ? `Preferred genres: ${preferences.genreSlugs.join(", ")}`
    : "";

  const playStyle = preferences.playStyles.length
    ? `Play style preferences: ${preferences.playStyles.join(", ")}`
    : "";

  return `You are a expert video game recommendation engine. Analyse this player's gaming history and taste profile, then recommend 10 games they haven't played yet.

RATED GAMES (most important signals):
${ratedLines || "None yet"}

HIGH PLAYTIME UNRATED GAMES (secondary signals):
${unratedLines || "None"}

${prefGenres}
${playStyle}

Games already in their library (DO NOT recommend these):
${[...libraryTitles].join(", ")}

Instructions:
- Look for deep patterns: not just genres, but themes, mechanics, tone, difficulty, pacing
- Consider playtime as a signal even for unrated games (300h in ARK = they like survival/grinding)
- Recommend games they likely haven't heard of as well as popular ones
- Mix platforms (PC, console classics are fine)
- Be specific about WHY each game suits this player based on their actual history

Respond ONLY with a JSON array, no markdown, no explanation outside the JSON:
[
  {
    "title": "exact game title as it appears on Steam/RAWG",
    "reason": "2-3 sentence personalised explanation referencing their specific games and playtime",
    "confidence": "high|medium",
    "tags": ["tag1", "tag2", "tag3"]
  }
]`;
}

// routes all steam api calls through our vercel serverless function
async function steamProxy(params) {
  const url = new URL("/api/steam", window.location.origin);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url.toString());
  const json = await r.json();
  if (!r.ok) throw new Error(json.error || `Steam proxy ${r.status}`);
  return json;
}

// persist to localStorage so nothing's lost on refresh
const STORAGE_KEY = "gf_v5";

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? null; }
  catch { return null; }
}
function saveState(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
function uid() {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
}

const PLAY_STYLES = [
  { id: "singleplayer", label: "Solo", icon: "🎧" },
  { id: "multiplayer",  label: "Multiplayer", icon: "👥" },
  { id: "co-op",        label: "Co-op", icon: "🤝" },
];

// main app — all state lives here
export default function App() {
  const saved = useMemo(() => loadState(), []);

  const [tab, setTab] = useState("recommendations");
  const [rawgGenres, setRawgGenres] = useState([]);
  const [genresLoaded, setGenresLoaded] = useState(false);

  const [preferences, setPreferences] = useState(() => saved?.preferences ?? {
    genreSlugs: [], playStyles: [],
  });

  const [library, setLibrary] = useState(() =>
    Array.isArray(saved?.library) ? dedupeLibrary(saved.library) : []
  );

  const [steamProfile, setSteamProfile] = useState(() => saved?.steamProfile ?? null);

  // recs from gemini, each with rawg data attached for cover art
  const [aiRecs, setAiRecs]           = useState(() => saved?.aiRecs ?? []);
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiError, setAiError]         = useState("");
  const [aiLastRun, setAiLastRun]     = useState(() => saved?.aiLastRun ?? null);

  const [dbSyncedFor, setDbSyncedFor] = useState(null);

  // persist to localStorage immediately; debounce DB writes until initial DB sync completes
  useEffect(() => {
    saveState({ preferences, library, steamProfile, aiRecs, aiLastRun });
    if (!steamProfile || dbSyncedFor !== steamProfile.steamid) return;
    const timer = setTimeout(() => {
      fetch("/api/steam?action=savestate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          steamId: steamProfile.steamid,
          profile: steamProfile,
          library,
          preferences,
        }),
      }).catch(() => { /* ignore */ });
    }, 800);
    return () => clearTimeout(timer);
  }, [preferences, library, steamProfile, aiRecs, aiLastRun, dbSyncedFor]);

  // sync from DB whenever a Steam profile is loaded or newly connected
  useEffect(() => {
    const steamId = steamProfile?.steamid;
    if (!steamId) {
      setDbSyncedFor(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/steam?action=getstate&steamId=${encodeURIComponent(steamId)}`);
        if (!r.ok || cancelled) return;
        const { library: dbLibrary, preferences: dbPrefs } = await r.json();
        if (Array.isArray(dbLibrary) && dbLibrary.length > 0) {
          setLibrary((prev) => dedupeLibrary([...prev, ...dbLibrary]));
        }
        if (dbPrefs && (dbPrefs.genreSlugs?.length || dbPrefs.playStyles?.length)) {
          setPreferences((prev) => (
            prev.genreSlugs.length === 0 && prev.playStyles.length === 0 ? dbPrefs : prev
          ));
        }
      } catch { /* ignore */ }
      finally {
        if (!cancelled) setDbSyncedFor(steamId);
      }
    })();
    return () => { cancelled = true; };
  }, [steamProfile?.steamid]);

  useEffect(() => {
    fetchGenres().then((g) => { setRawgGenres(g); setGenresLoaded(true); }).catch(() => {});
  }, []);

  // auto-hydrate any saved AI recommendations that are missing a Steam appid or live header image
  useEffect(() => {
    const missing = aiRecs.filter((r) => !r.appid || !r.steamHeader);
    if (!missing.length) return;
    let cancelled = false;
    (async () => {
      const resolved = await Promise.all(
        missing.map(async (rec, i) => {
          await new Promise((r) => setTimeout(r, i * 120));
          let appid = rec.appid;
          if (!appid) {
            const steamMatch = await steamSearchOne(rec.title);
            if (steamMatch?.appid) appid = String(steamMatch.appid);
          }
          return { id: rec.id, appid };
        })
      );
      if (cancelled) return;
      const appids = resolved.map((r) => r.appid).filter(Boolean);
      const details = appids.length ? await fetchSteamBatchDetails(appids) : {};
      if (cancelled) return;
      const byId = new Map(
        resolved.map(({ id, appid }) => {
          const s = appid ? details[appid] : null;
          const steamData = s?.found ? s : null;
          return [id, {
            appid: appid ?? null,
            steamHeader: steamData?.background ?? null,
            steamGenres: steamData?.genres ?? [],
          }];
        })
      );
      setAiRecs((prev) => prev.map((rec) => {
        const patch = byId.get(rec.id);
        if (!patch) return rec;
        return {
          ...rec,
          appid: patch.appid ?? rec.appid,
          steamHeader: patch.steamHeader ?? rec.steamHeader,
          steamGenres: patch.steamGenres.length ? patch.steamGenres : (rec.steamGenres ?? []),
        };
      }));
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // build prompt → call gemini → attach rawg data to each result
  async function generateAiRecs() {
    if (library.length === 0) {
      setAiError("Add some games to your library first, then generate recommendations.");
      return;
    }
    setAiLoading(true);
    setAiError("");
    try {
      const prompt = buildRecommendationPrompt(library, preferences);
      const raw = await askGemini(prompt);

      // gemini sometimes wraps the json in ``` blocks, strip those out
      const clean = raw.replace(/```json|```/g, "").trim();
      const suggestions = JSON.parse(clean);

      // look up each title on Steam Store + RAWG in parallel so we always get real art, appid & genres
      const initial = await Promise.all(
        suggestions.map(async (s, i) => {
          await new Promise((r) => setTimeout(r, i * 150));
          const [steamMatch, rawgResult] = await Promise.all([
            steamSearchOne(s.title),
            rawgSearchOne(s.title),
          ]);
          const rawgData = rawgResult && fuzzyScore(cleanSearchTitle(s.title), rawgResult.name) >= 0.6
            ? rawgResult
            : null;
          const appid = steamMatch?.appid
            ? String(steamMatch.appid)
            : (rawgData?.id ? await getSteamAppid(rawgData.id) : null);
          return { ...s, id: uid(), rawgData, appid };
        })
      );

      // fetch live Steam Store header_image + genres for all matched appids in 1 batch request
      const matchedAppids = initial.map((r) => r.appid).filter(Boolean);
      const steamDetails = matchedAppids.length ? await fetchSteamBatchDetails(matchedAppids) : {};
      const enriched = initial.map((rec) => {
        const s = rec.appid ? steamDetails[rec.appid] : null;
        const steamData = s?.found ? s : null;
        return {
          ...rec,
          steamHeader: steamData?.background ?? null,
          steamGenres: steamData?.genres ?? [],
        };
      });

      setAiRecs(enriched);
      setAiLastRun(new Date().toISOString());
    } catch (e) {
      setAiError(e.message || "AI recommendation failed.");
    } finally {
      setAiLoading(false);
    }
  }

  // helpers to add, rate, remove and update hours
  function addToLibrary(game) {
    const id = game.id ?? game.rawgData?.id;
    if (!id) return;
    if (library.some((x) => x.rawgId === String(id))) return;
    setLibrary((prev) => [{
      id: uid(), rawgId: String(id), title: game.name ?? game.title,
      background: game.background_image ?? game.rawgData?.background_image,
      genres: (game.genres ?? game.rawgData?.genres ?? []).map((g) => typeof g === "string" ? g : g.slug),
      hours: 0, rating: 0, source: "manual",
    }, ...prev]);
  }

  async function enrichEntries(entries, { forceRefreshArt = false } = {}) {
    if (!entries.length) return;
    const appids = entries.map((e) => e.appid).filter(Boolean);
    const steamMap = appids.length ? await fetchSteamBatchDetails(appids) : {};

    // First pass: apply Steam's live Store header_image + genres immediately (batched 20 at a time)
    const needsRawg = [];
    const steamUpdates = new Map();
    for (const entry of entries) {
      const s = entry.appid ? steamMap[entry.appid] : null;
      const steamData = s?.found ? s : null;
      const genres = steamData?.genres ?? [];
      const isNonGame = Boolean(steamData?.type && steamData.type !== "game");
      const steamArt = steamData?.background || null;

      if (steamData && (genres.length > 0 || isNonGame) && steamArt) {
        steamUpdates.set(entry.id, {
          genres: genres.length ? genres : (entry.genres ?? []),
          background: steamArt,
          enriched: true,
          isNonGame,
        });
      } else {
        if (steamData) {
          steamUpdates.set(entry.id, {
            genres: genres.length ? genres : (entry.genres ?? []),
            background: steamArt ?? (forceRefreshArt ? null : entry.background),
            isNonGame,
          });
        }
        needsRawg.push({ entry, steamData });
      }
    }

    if (steamUpdates.size > 0) {
      setLibrary((prev) => prev.map((g) => steamUpdates.has(g.id) ? { ...g, ...steamUpdates.get(g.id) } : g));
    }

    // Second pass: fall back to RAWG only for games where Steam didn't return art or genres
    const CONCURRENCY = 4;
    for (let i = 0; i < needsRawg.length; i += CONCURRENCY) {
      const batch = needsRawg.slice(i, i + CONCURRENCY);
      const batchUpdates = new Map();
      await Promise.all(
        batch.map(async ({ entry, steamData }) => {
          const rawgData = await rawgFallback(entry.title);
          const steamGenres = steamData?.genres ?? [];
          const rawgGenres = (rawgData?.genres ?? []).map((x) => x.slug);
          const genres = steamGenres.length ? steamGenres : (rawgGenres.length ? rawgGenres : (entry.genres ?? []));
          const background =
            steamData?.background ??
            rawgData?.background_image ??
            (entry.appid ? steamHeaderUrl(entry.appid) : entry.background);

          batchUpdates.set(entry.id, {
            rawgId: rawgData ? String(rawgData.id) : entry.rawgId,
            genres,
            background,
            enriched: true,
            isNonGame: Boolean(steamData?.type && steamData.type !== "game"),
          });
        })
      );
      if (batchUpdates.size > 0) {
        setLibrary((prev) => prev.map((g) => batchUpdates.has(g.id) ? { ...g, ...batchUpdates.get(g.id) } : g));
      }
      if (i + CONCURRENCY < needsRawg.length) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }

  async function addSteamGamesToLibrary(steamGames) {
    const existingKeys = new Set(library.map((x) => canonicalTitle(x.title)));
    const incoming = dedupeLibrary(
      steamGames.map((g) => ({
        id: uid(), rawgId: null, title: g.name,
        background: steamHeaderUrl(g.appid), genres: [],
        hours: Math.round((g.playtime_forever ?? 0) / 60),
        rating: 0, source: "steam", appid: g.appid, enriched: false,
      }))
    );
    const newEntries = incoming.filter((g) => !existingKeys.has(canonicalTitle(g.title)));
    if (!newEntries.length) return;
    setLibrary((prev) => dedupeLibrary([...newEntries, ...prev]));
    await enrichEntries(newEntries);
  }

  async function enrichUnclassified() {
    const needsMatch = library.filter(
      (g) => g.source === "steam" && (!g.genres || g.genres.length === 0)
    );
    await enrichEntries(needsMatch);
  }

  async function refreshSteamCovers() {
    const steamEntries = library.filter((g) => g.source === "steam" && g.appid);
    await enrichEntries(steamEntries, { forceRefreshArt: true });
  }

  function rateGame(id, rating) {
    setLibrary((prev) => prev.map((g) => g.id === id ? { ...g, rating } : g));
  }
  function removeGame(id) {
    setLibrary((prev) => prev.filter((g) => g.id !== id));
  }
  function updateHours(id, hours) {
    setLibrary((prev) => prev.map((g) => g.id === id ? { ...g, hours: Number(hours) || 0 } : g));
  }

  const totalHours      = useMemo(() => library.reduce((s, g) => s + (g.hours || 0), 0), [library]);
  const steamGamesCount = useMemo(() => library.filter((g) => g.source === "steam").length, [library]);
  const ratedCount      = useMemo(() => library.filter((g) => g.rating > 0).length, [library]);
  const libraryIds      = useMemo(() => new Set(library.map((x) => x.rawgId).filter(Boolean)), [library]);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="pointer-events-none fixed inset-0" style={{
        background: "radial-gradient(ellipse at 20% 20%, rgba(139,92,246,.15) 0%, transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(59,130,246,.08) 0%, transparent 50%)",
      }} />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-8">

        {/* top bar */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="sr-only">Game Finder</h1>
            <img src="/logo-full.png" alt="Game Finder" className="h-9 sm:h-10 w-auto object-contain" />
            <p className="text-xs text-white/50 mt-1">
              AI-Powered · Steam &amp; RAWG
              {steamProfile && <span className="text-blue-400"> · {steamProfile.name}</span>}
              {" "}· {library.length} games · {ratedCount} rated
            </p>
          </div>
          {steamProfile?.avatar && (
            <img src={steamProfile.avatar} alt={steamProfile.name} className="h-8 w-8 rounded-full border border-blue-500/50" />
          )}
        </div>

        {/* tab switcher */}
        <div className="mt-6 rounded-full bg-white/5 border border-white/10 p-1 flex backdrop-blur-xl">
          {[
            { id: "recommendations", label: "🤖 AI Picks" },
            { id: "preferences",     label: "⚙️ Preferences" },
            { id: "library",         label: `📚 Library (${library.length})` },
          ].map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={["flex-1 rounded-full py-2 text-sm transition px-3 min-w-0 truncate",
                tab === t.id ? "bg-white/10 text-white border border-white/15" : "text-white/50 hover:bg-white/5 hover:text-white"].join(" ")}
            >{t.label}</button>
          ))}
        </div>

        {/* active tab content */}
        <div className="mt-6 rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/10 p-6 shadow-2xl shadow-black/40">
          {tab === "recommendations" && (
            <AiRecommendationsTab
              recs={aiRecs} loading={aiLoading} error={aiError}
              lastRun={aiLastRun} library={library} ratedCount={ratedCount}
              libraryIds={libraryIds}
              onGenerate={generateAiRecs}
              onAddToLibrary={addToLibrary}
              onGoLibrary={() => setTab("library")}
            />
          )}
          {tab === "preferences" && (
            <PreferencesTab
              preferences={preferences} setPreferences={setPreferences}
              rawgGenres={rawgGenres} genresLoaded={genresLoaded}
            />
          )}
          {tab === "library" && (
            <LibraryTab
              library={library} totalHours={totalHours}
              ratedCount={ratedCount} libraryIds={libraryIds}
              onAdd={addToLibrary} onRate={rateGame}
              onRemove={removeGame} onHours={updateHours}
              steamProfile={steamProfile} setSteamProfile={setSteamProfile}
              onImportSteam={addSteamGamesToLibrary}
              steamGamesCount={steamGamesCount}
              onEnrichUnclassified={enrichUnclassified}
              onRefreshCovers={refreshSteamCovers}
            />
          )}
        </div>

        <p className="mt-8 text-center text-xs text-white/30">
          AI by Google Gemini · Game data from RAWG.io · Library stored locally
        </p>
      </div>
    </div>
  );
}

// ai picks tab
function AiRecommendationsTab({ recs, loading, error, lastRun, library, ratedCount, libraryIds, onGenerate, onAddToLibrary, onGoLibrary }) {
  const hasLibrary = library.length > 0;
  const timeAgo = lastRun ? formatTimeAgo(lastRun) : null;

  return (
    <div>
      {/* title + generate button */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            🤖 AI Game Recommendations
            <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-300">Gemini 3.5 Flash</span>
          </h2>
          <p className="text-sm text-white/50 mt-1">
            {ratedCount > 0
              ? `Analysing ${ratedCount} rated game${ratedCount !== 1 ? "s" : ""} + ${library.length - ratedCount} unrated to find your perfect next game`
              : "Rate games in your Library to get more personalised recommendations"}
          </p>
        </div>
        <button
          onClick={onGenerate}
          disabled={loading || !hasLibrary}
          className="shrink-0 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-semibold transition flex items-center gap-2"
        >
          {loading ? (
            <><span className="animate-spin">⟳</span> Thinking…</>
          ) : (
            <>{recs.length > 0 ? "🔄 Regenerate" : "✨ Generate"}</>
          )}
        </button>
      </div>

      {/* empty state when library is empty */}
      {!hasLibrary && (
        <div className="mt-6 rounded-2xl bg-black/20 border border-white/10 p-10 text-center">
          <div className="text-4xl mb-3">📚</div>
          <h3 className="font-semibold">Add games to your library first</h3>
          <p className="text-sm text-white/50 mt-2 max-w-md mx-auto">
            Connect your Steam account or manually add games you've played. The AI analyses your actual play history to find patterns.
          </p>
          <button onClick={onGoLibrary} className="mt-4 rounded-xl bg-purple-600 hover:bg-purple-500 transition px-5 py-2.5 text-sm font-semibold">
            Go to Library →
          </button>
        </div>
      )}

      {/* error banner */}
      {error && (
        <div className="mt-4 rounded-xl bg-red-900/30 border border-red-500/30 px-4 py-3 text-sm text-red-300">
          ⚠️ {error}
        </div>
      )}

      {/* skeleton while gemini thinks */}
      {loading && (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-purple-300/70 text-center animate-pulse">
            ✨ Gemini is analysing your gaming profile…
          </p>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/5 animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
          ))}
        </div>
      )}

      {/* recommendation cards */}
      {!loading && recs.length > 0 && (
        <>
          {timeAgo && (
            <p className="mt-3 text-xs text-white/30">Last generated {timeAgo} · {recs.length} recommendations</p>
          )}
          <div className="mt-3 space-y-3">
            {recs.map((rec) => (
              <AiRecCard
                key={rec.id}
                rec={rec}
                inLibrary={rec.rawgData ? libraryIds.has(String(rec.rawgData.id)) : false}
                onAdd={() => onAddToLibrary(rec.rawgData
                  ? { ...rec.rawgData, name: rec.title }
                  : { id: uid(), name: rec.title, background_image: null, genres: [] }
                )}
              />
            ))}
          </div>
        </>
      )}

      {/* nudge to hit generate */}
      {!loading && hasLibrary && recs.length === 0 && !error && (
        <div className="mt-6 rounded-2xl bg-purple-600/10 border border-purple-500/20 p-6 text-center">
          <div className="text-3xl mb-2">✨</div>
          <p className="text-sm text-white/70">
            Hit <strong className="text-white">Generate</strong> and Gemini will analyse your library to find games that match your specific taste — not just your genres, but your playstyle, preferences and patterns.
          </p>
          {ratedCount === 0 && (
            <p className="text-xs text-amber-400/80 mt-2">
              💡 Tip: Rate some games in your Library first for much better results
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function AiRecCard({ rec, inLibrary, onAdd }) {
  const [expanded, setExpanded] = useState(false);
  const g = rec.rawgData;
  const score = g?.metacritic;
  const scoreColor = score >= 75 ? "text-green-400" : score >= 50 ? "text-yellow-400" : "text-red-400";
  const steamUrl = rec.appid
    ? `https://store.steampowered.com/app/${rec.appid}`
    : `https://store.steampowered.com/search/?term=${encodeURIComponent(rec.title)}`;

  const genreLabels = g?.genres?.length
    ? g.genres.slice(0, 3).map((x) => x.name)
    : (rec.steamGenres ?? []).slice(0, 3).map((slug) =>
        slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      );

  return (
    <div className="group rounded-2xl bg-black/30 border border-white/10 overflow-hidden hover:border-white/20 transition">
      <div className="flex flex-col sm:flex-row sm:items-center gap-0 sm:gap-4 sm:p-4">
        {/* thumbnail, links to steam */}
        <a href={steamUrl} target="_blank" rel="noopener noreferrer" className="relative w-full sm:w-56 aspect-[460/215] shrink-0 overflow-hidden sm:rounded-xl">
          <GameImage
            src={rec.steamHeader || (rec.appid ? steamHeaderUrl(rec.appid) : g?.background_image)}
            appid={rec.appid}
            fallbackSrc={g?.background_image}
            alt={rec.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            placeholderClassName="w-full h-full bg-white/5 flex items-center justify-center text-3xl"
          />
        </a>

        {/* title, genres, reason, tags */}
        <div className="flex-1 p-4 sm:p-0 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <a href={steamUrl} target="_blank" rel="noopener noreferrer"
                className="font-bold text-base leading-tight hover:text-purple-300 transition"
              >{rec.title}</a>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {genreLabels.length > 0 && <span className="text-xs text-white/40">{genreLabels.join(" · ")}</span>}
                {rec.confidence === "high" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 border border-green-400/30 text-green-300">Strong match</span>
                )}
                {score && <span className={`text-xs font-bold ${scoreColor}`}>MC {score}</span>}
              </div>
            </div>
            <button
              onClick={onAdd} disabled={inLibrary}
              className={["shrink-0 rounded-lg text-xs px-3 py-1.5 font-semibold transition border",
                inLibrary ? "bg-white/5 border-white/10 text-white/30 cursor-default" : "bg-purple-600/80 hover:bg-purple-500 border-purple-500/50 text-white"].join(" ")}
            >{inLibrary ? "✓ In Library" : "+ Add"}</button>
          </div>

          {/* why gemini thinks you'll like it */}
          <div className="mt-2">
            <p className={["text-sm text-white/70 leading-relaxed", !expanded ? "line-clamp-2" : ""].join(" ")}>
              <span className="text-purple-400 font-medium">Why you'll like it: </span>
              {rec.reason}
            </p>
            {rec.reason?.length > 120 && (
              <button onClick={() => setExpanded((v) => !v)} className="text-xs text-white/30 hover:text-white/60 mt-1 transition">
                {expanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>

          {/* tag pills */}
          {rec.tags?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {rec.tags.map((t) => (
                <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/40">{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatTimeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// genre + play style preferences tab
function PreferencesTab({ preferences, setPreferences, rawgGenres, genresLoaded }) {
  function toggleGenre(slug) {
    setPreferences((p) => {
      const exists = p.genreSlugs.includes(slug);
      return { ...p, genreSlugs: exists ? p.genreSlugs.filter((x) => x !== slug) : [...p.genreSlugs, slug] };
    });
  }
  function toggleStyle(id) {
    setPreferences((p) => {
      const exists = p.playStyles.includes(id);
      return { ...p, playStyles: exists ? p.playStyles.filter((x) => x !== id) : [...p.playStyles, id] };
    });
  }
  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-purple-600/10 border border-purple-500/20 px-4 py-3 text-sm text-purple-300">
        💡 These preferences are sent to Gemini as additional context. The AI primarily learns from your rated games — so the more you rate, the better the recommendations.
      </div>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Favourite Genres</h3>
        <p className="text-sm text-white/50 mt-0.5">Hint to the AI about genres you enjoy</p>
        {!genresLoaded ? (
          <div className="mt-3 flex gap-2 flex-wrap">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-6 w-16 rounded-full bg-white/5 animate-pulse" />)}</div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {rawgGenres.map((g) => {
              const active = preferences.genreSlugs.includes(g.slug);
              return (
                <button key={g.slug} onClick={() => toggleGenre(g.slug)}
                  className={["text-xs px-3 py-1.5 rounded-full border transition",
                    active ? "bg-purple-600 border-purple-500 text-white font-semibold" : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10"].join(" ")}
                >{g.name}</button>
              );
            })}
          </div>
        )}
      </section>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Play Style</h3>
        <p className="text-sm text-white/50 mt-0.5">How do you prefer to play?</p>
        <div className="mt-3 flex gap-3 flex-wrap">
          {PLAY_STYLES.map((ps) => {
            const active = preferences.playStyles.includes(ps.id);
            return (
              <button key={ps.id} onClick={() => toggleStyle(ps.id)}
                className={["px-4 py-2 rounded-xl border text-sm transition",
                  active ? "bg-purple-600 border-purple-500 text-white font-semibold" : "bg-white/5 border-white/10 text-white/60 hover:text-white"].join(" ")}
              >{ps.icon} {ps.label}</button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// library tab — search, sort, steam import
function LibraryTab({ library, totalHours, ratedCount, libraryIds, onAdd, onRate, onRemove, onHours, steamProfile, setSteamProfile, onImportSteam, steamGamesCount, onEnrichUnclassified, onRefreshCovers }) {
  const [query, setQuery]             = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching]     = useState(false);
  const [refreshingArt, setRefreshingArt] = useState(false);
  const [filterRated, setFilterRated] = useState(false);
  const [sortBy, setSortBy]           = useState("recent");
  const debounceRef                   = useRef(null);

  async function handleRefreshCovers() {
    setRefreshingArt(true);
    try { await onRefreshCovers(); }
    finally { setRefreshingArt(false); }
  }

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  function handleSearch(val) {
    setQuery(val);
    clearTimeout(debounceRef.current);
    if (!val.trim()) { setSearchResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try { const d = await searchGames(val); setSearchResults(d.results ?? []); }
      catch { /* ignore */ } finally { setSearching(false); }
    }, 500);
  }

  const visible = useMemo(() => {
    let items = [...library];
    if (filterRated) items = items.filter((g) => g.rating > 0);
    if (sortBy === "hours")  items.sort((a, b) => b.hours - a.hours);
    else if (sortBy === "rating") items.sort((a, b) => b.rating - a.rating);
    else if (sortBy === "title")  items.sort((a, b) => a.title.localeCompare(b.title));
    return items;
  }, [library, filterRated, sortBy]);

  return (
    <div className="space-y-5">
      <SteamConnectCard
        profile={steamProfile} setProfile={setSteamProfile}
        onImport={onImportSteam} importedCount={steamGamesCount}
      />

      {/* nudge to start rating games */}
      {library.length > 0 && ratedCount === 0 && (
        <div className="rounded-xl bg-amber-600/10 border border-amber-500/20 px-4 py-3 text-sm text-amber-300">
          ⭐ Rate your games — the AI uses your ratings as its primary signal for recommendations. Even a few ratings makes a huge difference.
        </div>
      )}

      {/* nudge to match steam games missing genres */}
      {library.some((g) => g.source === "steam" && (!g.genres || g.genres.length === 0)) && (
        <div className="rounded-xl bg-blue-600/10 border border-blue-500/20 px-4 py-3 text-sm text-blue-300 flex items-center justify-between gap-3">
          <span>🔍 Some Steam games need genre data matched.</span>
          <button onClick={onEnrichUnclassified} className="shrink-0 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white transition">
            Match Now
          </button>
        </div>
      )}

      {/* rawg search to manually add games */}
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Search & Add Games</h3>
        <p className="text-sm text-white/50 mt-0.5">Search RAWG's database of 500k+ titles</p>
        <div className="relative mt-3">
          <input value={query} onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search games…"
            className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-2.5 outline-none text-sm placeholder:text-white/30"
          />
          {searching && <div className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 text-xs">Searching…</div>}
        </div>
        {searchResults.length > 0 && (
          <div className="mt-2 rounded-xl border border-white/10 overflow-hidden divide-y divide-white/5">
            {searchResults.map((g) => {
              const inLib = libraryIds.has(String(g.id));
              return (
                <div key={g.id} className="flex items-center gap-3 px-3 py-2 bg-black/30 hover:bg-black/50 transition">
                  {g.background_image && <img src={g.background_image} alt={g.name} className="h-9 w-14 rounded object-cover shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{g.name}</div>
                    <div className="text-xs text-white/40">{(g.genres ?? []).map((x) => x.name).join(", ")}</div>
                  </div>
                  <button onClick={() => { onAdd(g); setQuery(""); setSearchResults([]); }} disabled={inLib}
                    className={["text-xs px-3 py-1.5 rounded-lg font-semibold transition shrink-0",
                      inLib ? "text-white/30 cursor-default" : "bg-purple-600/80 hover:bg-purple-500 text-white"].join(" ")}
                  >{inLib ? "✓" : "+ Add"}</button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* sorted/filtered list of library games */}
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="font-semibold">Your Library</h3>
            <p className="text-xs text-white/40 mt-0.5">{library.length} games · {totalHours}h total · {ratedCount} rated</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {steamGamesCount > 0 && (
              <button onClick={handleRefreshCovers} disabled={refreshingArt}
                className="text-xs px-3 py-1.5 rounded-lg border border-white/10 text-white/50 hover:text-white disabled:opacity-40 transition"
              >{refreshingArt ? "Refreshing…" : "🖼️ Refresh Covers"}</button>
            )}
            <button onClick={() => setFilterRated((v) => !v)}
              className={["text-xs px-3 py-1.5 rounded-lg border transition",
                filterRated ? "bg-purple-600/30 border-purple-500/50 text-purple-300" : "border-white/10 text-white/50 hover:text-white"].join(" ")}
            >⭐ Rated only</button>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
              className="text-xs rounded-lg bg-black/30 border border-white/10 px-3 py-1.5 outline-none text-white/70"
            >
              <option value="recent">Recent</option>
              <option value="rating">Rating ↓</option>
              <option value="hours">Hours ↓</option>
              <option value="title">A–Z</option>
            </select>
          </div>
        </div>
        {visible.length === 0 ? (
          <div className="mt-6 text-center text-white/40 text-sm py-8">
            {library.length === 0 ? "Add games using the search above or connect Steam." : "No games match filter."}
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {visible.map((g) => <LibraryItem key={g.id} game={g} onRate={onRate} onRemove={onRemove} onHours={onHours} />)}
          </div>
        )}
      </section>
    </div>
  );
}

// steam connect + import card
function SteamConnectCard({ profile, setProfile, onImport, importedCount }) {
  const [steamInput, setSteamInput]       = useState("");
  const [error, setError]                 = useState("");
  const [loading, setLoading]             = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const importDone = importedCount > 0;

  async function handleConnect() {
    const input = steamInput.trim();
    if (!input) { setError("Enter your Steam ID or profile URL."); return; }
    setLoading(true); setError("");
    try {
      let steamid;
      const idMatch = input.match(/(?:profiles\/|^)(\d{17})/);
      const vanityMatch = input.match(/steamcommunity\.com\/id\/([^/?]+)/);
      if (idMatch) {
        steamid = idMatch[1];
      } else {
        const vanity = vanityMatch ? vanityMatch[1] : input;
        const resolved = await steamProxy({ action: "resolve", vanity });
        steamid = resolved.steamid;
      }
      const prof = await steamProxy({ action: "profile", steamid });
      setProfile({ ...prof, steamid });
    } catch (e) {
      setError(e.message || "Could not find Steam profile.");
    } finally { setLoading(false); }
  }

  async function handleImport() {
    if (!profile) return;
    setImportLoading(true); setError("");
    try {
      const data = await steamProxy({ action: "games", steamid: profile.steamid });
      if (data.private) {
        setError("Your Steam library is private. Set Game Details to Public in your Steam Privacy Settings.");
        return;
      }
      await onImport(data.games ?? []);
    } catch (e) {
      setError(e.message || "Import failed.");
    } finally { setImportLoading(false); }
  }

  function handleDisconnect() {
    setProfile(null);
    setSteamInput(""); setError("");
  }

  if (!profile) return (
    <div className="rounded-2xl bg-linear-to-br from-blue-900/30 to-blue-950/30 border border-blue-500/20 p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🟦</span>
          <div><div className="font-semibold text-sm">Connect Steam Account</div><div className="text-xs text-white/50">Enter your Steam profile URL or 17-digit ID</div></div>
        </div>
      </div>
      <div className="flex gap-2">
        <input value={steamInput} onChange={(e) => setSteamInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConnect()}
          placeholder="steamcommunity.com/id/username  or  76561198…"
          className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-sm outline-none placeholder:text-white/20"
        />
        <button onClick={handleConnect} disabled={loading}
          className="rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold transition"
        >{loading ? "…" : "Connect"}</button>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      <p className="mt-2 text-xs text-white/30">Ensure your Steam profile visibility is set to <strong className="text-white/50">Public</strong>.</p>
    </div>
  );

  return (
    <div className="rounded-2xl bg-linear-to-br from-blue-900/30 to-blue-950/30 border border-blue-500/20 p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          {profile?.avatar && <img src={profile.avatar} alt={profile.name} className="h-10 w-10 rounded-full border border-blue-400/40" />}
          <div>
            <div className="font-semibold text-sm flex items-center gap-2"><span className="text-blue-400">✓</span> {profile?.name}</div>
            <div className="text-xs text-white/50">{importDone ? `${importedCount} Steam games in library` : "Ready to import your library"}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleImport} disabled={importLoading}
            className={["rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50",
              importDone ? "bg-white/5 hover:bg-white/10 border border-white/10 text-xs" : "bg-blue-600 hover:bg-blue-500 text-white"].join(" ")}
          >{importLoading ? "Importing…" : importDone ? "🔄 Re-sync" : "Import Library"}</button>
          <button onClick={handleDisconnect} className="text-xs text-white/30 hover:text-red-400 transition">Disconnect</button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}

// 5-star rating — click the same star again to clear it
function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star}
          onMouseEnter={() => setHover(star)} onMouseLeave={() => setHover(0)}
          onClick={() => onChange(star === value ? 0 : star)}
          className="text-base transition-transform hover:scale-110"
        >
          <span style={{ color: star <= (hover || value) ? "#f59e0b" : "rgba(255,255,255,0.15)" }}>★</span>
        </button>
      ))}
    </div>
  );
}

// single game row in the library
function LibraryItem({ game, onRate, onRemove, onHours }) {
  const [editing, setEditing] = useState(false);
  const [hoursVal, setHoursVal] = useState(String(game.hours || 0));

  const gameUrl = game.appid
    ? `https://store.steampowered.com/app/${game.appid}`
    : `https://www.google.com/search?q=${encodeURIComponent(game.title + " game")}`;

  return (
    <div className="rounded-xl bg-black/30 border border-white/10 overflow-hidden">
      <div className="flex items-start gap-3 p-3">
        <a href={gameUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <GameImage
            src={game.background}
            appid={game.appid}
            alt={game.title}
            className="h-13 w-28 rounded-lg object-cover hover:opacity-80 transition"
            placeholderClassName="h-13 w-28 rounded-lg bg-white/5 flex items-center justify-center text-xl hover:bg-white/10 transition"
          />
        </a>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <a href={gameUrl} target="_blank" rel="noopener noreferrer"
              className="font-medium text-sm truncate hover:text-purple-300 transition"
            >{game.title}</a>
            {game.source === "steam" && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600/30 border border-blue-500/30 text-blue-300 shrink-0">Steam</span>
            )}
            {game.isNonGame && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-600/40 border border-zinc-500/30 text-zinc-400 shrink-0">Tool/DLC</span>
            )}
            {game.enriched === false && game.source === "steam" && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-600/20 border border-amber-500/30 text-amber-400 shrink-0 animate-pulse">Matching…</span>
            )}
          </div>
          <div className="text-xs text-white/40 mt-0.5">{(game.genres ?? []).join(", ") || "Unclassified"}</div>
          <div className="mt-2 flex items-center gap-3 flex-wrap">
            <StarRating value={game.rating || 0} onChange={(r) => onRate(game.id, r)} />
            {game.rating > 0
              ? <span className="text-xs text-amber-400/80">{game.rating}/5</span>
              : <span className="text-xs text-white/30 italic">Rate me</span>
            }
          </div>
          <div className="mt-1.5 text-xs text-white/40">
            {editing ? (
              <div className="flex items-center gap-1.5">
                <input type="number" min="0" value={hoursVal} onChange={(e) => setHoursVal(e.target.value)}
                  className="w-16 rounded bg-black/40 border border-white/10 px-2 py-0.5 outline-none text-white" autoFocus
                />
                <span>hrs</span>
                <button onClick={() => { onHours(game.id, hoursVal); setEditing(false); }} className="text-green-400 hover:text-green-300">✓</button>
                <button onClick={() => setEditing(false)} className="text-red-400 hover:text-red-300">✕</button>
              </div>
            ) : (
              <button onClick={() => { setHoursVal(String(game.hours || 0)); setEditing(true); }} className="hover:text-white/70 transition">🕐 {game.hours || 0}h played</button>
            )}
          </div>
        </div>
        <button onClick={() => onRemove(game.id)} className="text-white/20 hover:text-red-400 transition text-sm shrink-0">✕</button>
      </div>
    </div>
  );
}
