import { memo, useCallback, useEffect, useMemo, useState, useRef } from "react";
import { Show, SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/react";

// clean inline SVG icons (no external icon library needed)
const Icons = {
  steam: (cls = "w-6 h-6") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658a3.387 3.387 0 0 1 1.912-.59c.064 0 .125.004.188.006l2.861-4.142V8.91a4.528 4.528 0 0 1 4.524-4.524c2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012zm11.415-9.303a3.015 3.015 0 0 0-3.015-3.015 3.015 3.015 0 1 0 3.015 3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z" />
    </svg>
  ),
  xbox: (cls = "w-5 h-5") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M4.102 21.033C6.211 22.881 8.977 24 12 24c3.026 0 5.789-1.119 7.902-2.967 1.877-1.912-4.316-8.709-7.902-11.417-3.582 2.708-9.779 9.505-7.898 11.417zm11.16-14.406c2.5 2.961 7.484 10.313 6.076 12.912C23.002 17.48 24 14.861 24 12.004c0-3.34-1.365-6.362-3.57-8.536 0 0-.027-.022-.082-.042-.063-.022-.152-.045-.281-.045-.592 0-1.985.444-4.805 3.246zM3.654 3.426c-.055.02-.082.041-.082.041C1.365 5.642 0 8.664 0 12.004c0 2.854.998 5.473 2.661 7.533-1.401-2.605 3.579-9.951 6.08-12.91-2.82-2.803-4.214-3.246-4.806-3.246-.129 0-.218.023-.281.045zM12 3.551S9.055 1.828 6.755 1.746c-.903-.033-1.454.295-1.521.339C7.379.766 9.604 0 12 0c2.398 0 4.624.766 6.769 2.085-.067-.044-.618-.372-1.521-.339-2.3.082-5.248 1.805-5.248 1.805z" />
    </svg>
  ),
  gog: (cls = "w-5 h-5") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" fillOpacity="0.18" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="8.5" fontWeight="800" fontFamily="system-ui, sans-serif">GOG</text>
    </svg>
  ),
  epic: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M3.537 0C2.165 0 1.66.506 1.66 1.879V18.44c0 .931.465 1.434 1.32 1.787l7.977 3.314c.585.242.905.459 1.043.459.138 0 .458-.217 1.043-.459l7.977-3.314c.855-.353 1.32-.856 1.32-1.787V1.879C22.34.506 21.835 0 20.463 0H3.537zm1.28 2.4h14.366v15.424L12 20.803l-7.183-2.979V2.4zm2.417 2.25v10.22h4.14v-1.69H8.95v-2.66h2.14V8.83H8.95V6.34h2.424V4.65H7.234zm5.25 0v10.22h1.716v-3.79h.98c1.56 0 2.584-.89 2.584-3.22 0-2.32-1.024-3.21-2.584-3.21h-2.696zm1.716 1.62h.78c.66 0 1.04.43 1.04 1.59 0 1.17-.38 1.6-1.04 1.6h-.78V6.27z" />
    </svg>
  ),
  playstation: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M8.985 2.596v17.548l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.181.76.814.76 1.505v5.876c2.441 1.193 4.362-.002 4.362-3.153 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.393-1.502zm4.656 16.242l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.5V14.98l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.04 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.84zM1.807 18.6c-1.901-.545-2.214-1.668-1.352-2.32.801-.586 2.16-1.052 2.16-1.052l5.619-2.013v2.313L4.209 16.97c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12l1.921-.69v2.074c-.12.03-.255.06-.39.075-1.922.315-3.963.185-6.037-.535z" />
    </svg>
  ),
  nintendo: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M14.176 24h3.674c3.376 0 6.15-2.774 6.15-6.15V6.15C24 2.774 21.226 0 17.85 0h-3.674c-.128 0-.232.104-.232.232v23.536c0 .128.104.232.232.232zm4.588-10.977a1.918 1.918 0 1 1 0 3.836 1.918 1.918 0 0 1 0-3.836zM10.04 0H6.15C2.774 0 0 2.774 0 6.15v11.7C0 21.226 2.774 24 6.15 24h3.89c.128 0 .232-.104.232-.232V.232A.232.232 0 0 0 10.04 0zM8.316 21.976H6.15c-2.275 0-4.126-1.85-4.126-4.126V6.15c0-2.275 1.85-4.126 4.126-4.126h2.166v19.952zM5.21 6.72a1.766 1.766 0 1 0 0 3.532 1.766 1.766 0 0 0 0-3.532z" />
    </svg>
  ),
  sparkles: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </svg>
  ),
  sliders: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <line x1="21" x2="14" y1="4" y2="4" /><line x1="10" x2="3" y1="4" y2="4" />
      <line x1="21" x2="12" y1="12" y2="12" /><line x1="8" x2="3" y1="12" y2="12" />
      <line x1="21" x2="16" y1="20" y2="20" /><line x1="12" x2="3" y1="20" y2="20" />
      <line x1="14" x2="14" y1="2" y2="6" /><line x1="8" x2="8" y1="10" y2="14" /><line x1="16" x2="16" y1="18" y2="22" />
    </svg>
  ),
  library: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <rect width="7" height="7" x="3" y="3" rx="1.5" /><rect width="7" height="7" x="14" y="3" rx="1.5" />
      <rect width="7" height="7" x="14" y="14" rx="1.5" /><rect width="7" height="7" x="3" y="14" rx="1.5" />
    </svg>
  ),
  refresh: (cls = "w-3.5 h-3.5") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" />
    </svg>
  ),
  image: (cls = "w-3.5 h-3.5") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  ),
  star: (cls = "w-3.5 h-3.5") => (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
  clock: (cls = "w-3.5 h-3.5") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  gamepad: (cls = "w-6 h-6") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" />
      <line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" />
      <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
    </svg>
  ),
  user: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  ),
  users: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  coop: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M18 21a8 8 0 0 0-16 0" /><circle cx="10" cy="8" r="5" />
      <path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
    </svg>
  ),
  thumbsDown: (cls = "w-3.5 h-3.5") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="M17 14V2" />
      <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
    </svg>
  ),
  chevronDown: (cls = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
};

const steamHeaderUrl = (appid) =>
  `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;

function buildImageCandidates(src, appid, fallbackSrc) {
  const candidates = [];
  const push = (url) => {
    if (url && !url.includes("media.steampowered.com/steamapp/") && !candidates.includes(url)) {
      candidates.push(url);
    }
  };
  // Auto-repair legacy GOG URLs that had an invalid _product_tile_398.jpg suffix appended
  if (typeof src === "string" && src.includes("_product_tile_398.jpg")) {
    const stripped = src.replace(/_product_tile_398\.jpg$/i, "");
    if (/\.(jpe?g|png|webp)(\?|$)/i.test(stripped)) {
      push(stripped);
    } else {
      push(`${stripped}_product_card_v2_mobile_slider_639.jpg`);
      push(`${stripped}.jpg`);
    }
  } else {
    push(src);
  }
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
    return <div className={placeholderClassName}>{Icons.gamepad("w-6 h-6 text-white/25")}</div>;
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

  // Combine per-account playtime so duplicates across multiple accounts sum cleanly without double-counting re-syncs
  const mergedAccountHours = { ...(a.accountHours ?? {}), ...(b.accountHours ?? {}) };
  const accountKeys = Object.keys(mergedAccountHours);
  const combinedHours = accountKeys.length > 0
    ? Math.max(
        accountKeys.reduce((sum, k) => sum + (Number(mergedAccountHours[k]) || 0), 0),
        accountKeys.length === 1 ? Math.max(a.hours ?? 0, b.hours ?? 0) : 0
      )
    : Math.max(a.hours ?? 0, b.hours ?? 0);

  const sources = [...new Set([
    ...(a.sources ?? (a.source ? [a.source] : [])),
    ...(b.sources ?? (b.source ? [b.source] : [])),
  ])];

  const mergedGenres = (primary.genres?.length ?? 0) >= (secondary.genres?.length ?? 0)
    ? (primary.genres ?? [])
    : (secondary.genres ?? []);

  // Prefer official platform cover art (Steam Store / GOG / Xbox) over RAWG guesses
  const isOfficialArt = (url) =>
    Boolean(url && /steamstatic\.com|gog-statics\.com|gog\.com|xboxlive\.com|microsoft\.com|store-images\.s-microsoft\.com/i.test(url));
  const bestBg = (isOfficialArt(primary.background) && primary.background) ||
    (isOfficialArt(secondary.background) && secondary.background) ||
    primary.background ||
    secondary.background ||
    null;

  const newerLastPlayed = [a.lastPlayed, b.lastPlayed]
    .filter(Boolean)
    .sort()
    .pop() ?? null;

  return {
    ...secondary,
    ...primary,
    rating: Math.max(a.rating ?? 0, b.rating ?? 0),
    hours: combinedHours,
    accountHours: accountKeys.length > 0 ? mergedAccountHours : undefined,
    sources: sources.length > 0 ? sources : undefined,
    genres: mergedGenres,
    background: bestBg,
    rawgId: primary.rawgId || secondary.rawgId || null,
    appid: primary.appid ?? secondary.appid ?? null,
    storeUrl: primary.storeUrl || secondary.storeUrl || null,
    lastPlayed: newerLastPlayed,
    enriched: Boolean(a.enriched || b.enriched || mergedGenres.length > 0),
    isNonGame: Boolean(primary.isNonGame && secondary.isNonGame),
  };
}

function getStorefrontLinks(title, appid) {
  const q = encodeURIComponent(cleanSearchTitle(title));
  return [
    {
      id: "steam",
      label: "Steam",
      url: appid ? `https://store.steampowered.com/app/${appid}` : `https://store.steampowered.com/search/?term=${q}`,
      accent: "hover:border-blue-500/50 hover:bg-blue-500/10 text-blue-300",
    },
    {
      id: "epic",
      label: "Epic Games",
      url: `https://store.epicgames.com/en-US/browse?q=${q}`,
      accent: "hover:border-white/30 hover:bg-white/10 text-white/80",
    },
    {
      id: "gog",
      label: "GOG",
      url: `https://www.gog.com/en/games?query=${q}`,
      accent: "hover:border-purple-500/50 hover:bg-purple-500/10 text-purple-300",
    },
    {
      id: "xbox",
      label: "Xbox Store",
      url: `https://www.xbox.com/en-US/search?q=${q}`,
      accent: "hover:border-emerald-500/50 hover:bg-emerald-500/10 text-emerald-300",
    },
    {
      id: "ps",
      label: "PlayStation Store",
      url: `https://store.playstation.com/en-us/search/${q}`,
      accent: "hover:border-sky-500/50 hover:bg-sky-500/10 text-sky-300",
    },
    {
      id: "switch",
      label: "Nintendo eShop",
      url: `https://www.nintendo.com/us/search/#q=${q}`,
      accent: "hover:border-red-500/50 hover:bg-red-500/10 text-red-300",
    },
  ];
}

function getLibraryItemUrl(game) {
  if (typeof game.storeUrl === "string" && /^https:\/\//i.test(game.storeUrl)) return game.storeUrl;
  const q = encodeURIComponent(cleanSearchTitle(game.title));
  if (game.source === "xbox") return `https://www.xbox.com/en-US/search?q=${q}`;
  if (game.source === "gog") return `https://www.gog.com/en/games?query=${q}`;
  if (game.appid) return `https://store.steampowered.com/app/${game.appid}`;
  if (game.source === "steam") return `https://store.steampowered.com/search/?term=${q}`;
  return `https://www.google.com/search?q=${encodeURIComponent(cleanSearchTitle(game.title) + " game")}`;
}

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
const PRUNE_YEAR_OPTIONS = [1, 2, 3, 5, 10, 15, 20];

function isOlderThanYears(game, years) {
  if (!game?.lastPlayed) return false;
  const ts = new Date(game.lastPlayed).getTime();
  return !Number.isNaN(ts) && (Date.now() - ts) > years * YEAR_MS;
}

function StorefrontModal({ game, onClose }) {
  useEffect(() => {
    if (!game) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, onClose]);

  if (!game) return null;
  const links = getStorefrontLinks(game.title, game.appid);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm grid place-items-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-zinc-900 border border-white/15 p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GameImage
              src={game.steamHeader || (game.appid ? steamHeaderUrl(game.appid) : game.rawgData?.background_image)}
              appid={game.appid}
              fallbackSrc={game.rawgData?.background_image}
              alt={game.title}
              className="h-12 w-24 rounded-lg object-cover shrink-0"
              placeholderClassName="h-12 w-24 rounded-lg bg-white/5 flex items-center justify-center shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-bold text-base truncate">{game.title}</h3>
              <p className="text-xs text-white/45 mt-0.5">Choose a storefront to open</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white transition text-sm p-1">✕</button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {links.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className={["rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm font-medium transition flex items-center justify-between gap-2", s.accent].join(" ")}
            >
              <span className="flex items-center gap-2 truncate">
                {s.id === "steam" && Icons.steam("w-4 h-4 shrink-0")}
                {s.id === "epic" && Icons.epic("w-4 h-4 shrink-0")}
                {s.id === "gog" && Icons.gog("w-4 h-4 shrink-0")}
                {s.id === "xbox" && Icons.xbox("w-4 h-4 shrink-0")}
                {s.id === "ps" && Icons.playstation("w-4 h-4 shrink-0")}
                {s.id === "switch" && Icons.nintendo("w-4 h-4 shrink-0")}
                <span className="truncate">{s.label}</span>
              </span>
              <span className="text-xs opacity-50">↗</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

function libraryEntryKey(g) {
  return `${g.source || "manual"}:${canonicalTitle(g.title)}`;
}

const NON_GAME_TITLE_RE = /\b(digital goodies|goodie pack|soundtrack|original score|art\s?book|wallpapers?|bonus content|dedicated server|public test|test server|benchmark|mod tools|sdk)\b/i;

function dedupeLibrary(items) {
  const byKey = new Map();
  for (const g of items) {
    if (!g?.title || NON_GAME_TITLE_RE.test(g.title)) continue;
    const key = libraryEntryKey(g);
    const existing = byKey.get(key);
    byKey.set(key, existing ? mergeGameEntries(existing, g) : g);
  }
  return [...byKey.values()];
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
function buildRecommendationPrompt(library, preferences, previousRecs = [], hasSteam = false) {
  const realGames = library.filter((g) => !g.isNonGame);
  const loved = realGames
    .filter((g) => g.rating >= 4)
    .sort((a, b) => b.rating - a.rating || b.hours - a.hours);
  const mixed = realGames
    .filter((g) => g.rating === 3)
    .sort((a, b) => b.hours - a.hours);
  const disliked = realGames
    .filter((g) => g.rating > 0 && g.rating <= 2)
    .sort((a, b) => a.rating - b.rating);

  const unrated = realGames
    .filter((g) => g.rating === 0 && g.hours > 0)
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 20);

  const libraryTitles = [...new Set(library.map((g) => g.title))];
  const prevTitles = [...new Set(previousRecs.map((r) => r.title).filter(Boolean))];
  const dismissedTitles = [...new Set(preferences.dismissed ?? [])];

  const formatRated = (list) => list.map((g) =>
    `- "${g.title}" — ${g.rating}/5 stars, ${g.hours}h played, genres: ${g.genres.join(", ") || "unknown"}`
  ).join("\n");

  const unratedLines = unrated.map((g) =>
    `- "${g.title}" — ${g.hours}h played (unrated), genres: ${g.genres.join(", ") || "unknown"}`
  ).join("\n");

  const prefGenres = preferences.genreSlugs?.length
    ? `Preferred genres: ${preferences.genreSlugs.join(", ")}`
    : "";

  const prefSubgenres = preferences.subgenres?.length
    ? `Specific subgenres wanted: ${preferences.subgenres.join(", ")}`
    : "";

  const playStyle = preferences.playStyles?.length
    ? `Play style preferences: ${preferences.playStyles.join(", ")}`
    : "";

  const prefVibes = preferences.vibes?.length
    ? `Desired vibe & pacing: ${preferences.vibes.join(", ")}`
    : "";

  const selectedPlatforms = (preferences.platforms ?? [])
    .map((id) => PLATFORMS.find((p) => p.id === id)?.label ?? id);
  const hasPcContext = hasSteam || library.some((g) => g.source === "steam" || g.source === "gog");
  const hasXboxContext = library.some((g) => g.source === "xbox");
  const platformRule = selectedPlatforms.length
    ? `Target platforms (ONLY recommend games available on at least one of these): ${selectedPlatforms.join(", ")}`
    : hasPcContext && hasXboxContext
      ? "Target platforms (auto-filtered from library): ONLY recommend games available on PC (Steam / Epic / GOG) or Xbox."
      : hasPcContext
        ? "Target platforms (auto-filtered for PC player): ONLY recommend games available on PC via Steam, Epic Games, or GOG. Do NOT recommend console-only exclusives."
        : hasXboxContext
          ? "Target platforms (auto-filtered for Xbox player): ONLY recommend games available on Xbox."
          : "Target platforms: Mix of PC and major console titles.";

  const dismissedBlock = dismissedTitles.length
    ? `\nDISMISSED RECOMMENDATIONS (player marked "Not interested" — NEVER recommend these again and avoid very similar games):\n${dismissedTitles.join(", ")}\n`
    : "";

  const prevBlock = prevTitles.length
    ? `\nPreviously recommended (DO NOT repeat these — suggest fresh alternatives):\n${prevTitles.join(", ")}\n`
    : "";

  return `You are an expert video game recommendation engine. Analyse this player's gaming history and taste profile, then recommend 10 distinct games they haven't played yet.

LOVED GAMES (4–5 stars — strongest positive signals):
${formatRated(loved) || "None yet"}

MIXED / OKAY GAMES (3 stars):
${formatRated(mixed) || "None"}

DISLIKED GAMES (1–2 stars — avoid recommending games with similar flaws, tone, or core loops):
${formatRated(disliked) || "None"}

HIGH PLAYTIME UNRATED GAMES (strong secondary signals):
${unratedLines || "None"}

${prefGenres}
${prefSubgenres}
${playStyle}
${prefVibes}
${platformRule}

Games already in their library (DO NOT recommend these, nor remasters/editions of them):
${libraryTitles.join(", ")}
${dismissedBlock}${prevBlock}
Instructions:
- Look for deep patterns: not just genres, but themes, mechanics, tone, difficulty, pacing, and progression loops
- Consider playtime as a strong signal even for unrated games (e.g., 300h in a survival game = they enjoy deep survival/grinding)
- Provide a balanced mix: ~6 strong-match hits and ~4 lesser-known or hidden gems they likely haven't heard of
- Keep variety high: at most 2 games from the exact same subgenre
- Be specific about WHY each game suits this player, referencing their actual games and playtime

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
  { id: "singleplayer", label: "Solo", icon: "user" },
  { id: "multiplayer",  label: "Multiplayer", icon: "users" },
  { id: "co-op",        label: "Co-op", icon: "coop" },
];

const PLATFORMS = [
  { id: "steam",       label: "Steam / PC" },
  { id: "epic",        label: "Epic Games" },
  { id: "ps5",         label: "PlayStation 5" },
  { id: "xbox",        label: "Xbox" },
  { id: "switch",      label: "Nintendo Switch" },
];

const GENRE_SUBGENRES = {
  action: ["FPS", "Third-Person Shooter", "Soulslike", "Hack & Slash", "Stealth", "Extraction Shooter", "Survival", "Battle Royale", "Open World Action"],
  "role-playing-games-rpg": ["Action RPG", "CRPG / Tactical", "JRPG", "Open World RPG", "MMORPG", "Roguelike RPG", "Dungeon Crawler"],
  adventure: ["Story-Driven", "Atmospheric / Horror", "Metroidvania", "Point & Click", "Survival Adventure", "Open World"],
  shooter: ["Tactical FPS", "Hero Shooter", "Extraction Shooter", "Looter Shooter", "Boomer Shooter", "Arena Shooter"],
  strategy: ["RTS", "Turn-Based Strategy", "4X / Grand Strategy", "Tower Defense", "City Builder", "Deckbuilder"],
  simulation: ["Base Building", "Colony Sim", "Farming / Cozy", "Life Sim", "Management / Tycoon", "Sandbox"],
  indie: ["Roguelike / Roguelite", "Metroidvania", "Cozy / Chill", "Narrative / Mystery", "Precision Platformer", "Horror"],
  puzzle: ["First-Person Puzzle", "Detective / Mystery", "Automation / Logic", "Co-op Puzzle"],
  platformer: ["2D Platformer", "3D Platformer", "Metroidvania", "Precision Platformer"],
};

const VIBES = [
  "Story-Driven",
  "Chill / Cozy",
  "Competitive",
  "Challenging",
  "Atmospheric / Dark",
  "Short (<15h)",
  "Endless / Replayable",
  "Heavy Progression",
  "Fast-Paced",
  "Exploration",
];

const GUEST_AUTH = { enabled: false, isLoaded: true, isSignedIn: false, userId: null, getToken: async () => null };

function AppWithClerk() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const auth = useMemo(
    () => ({ enabled: true, isLoaded, isSignedIn: Boolean(isSignedIn), userId: userId ?? null, getToken }),
    [isLoaded, isSignedIn, userId, getToken]
  );
  return <AppContent auth={auth} />;
}

export default function App({ clerkEnabled = false }) {
  return clerkEnabled ? <AppWithClerk /> : <AppContent auth={GUEST_AUTH} />;
}

// main app — all state lives here
function AppContent({ auth }) {
  const saved = useMemo(() => loadState(), []);

  const [tab, setTab] = useState("recommendations");
  const [rawgGenres, setRawgGenres] = useState([]);
  const [genresLoaded, setGenresLoaded] = useState(false);

  const [preferences, setPreferences] = useState(() => ({
    genreSlugs: saved?.preferences?.genreSlugs ?? [],
    playStyles: saved?.preferences?.playStyles ?? [],
    platforms:  saved?.preferences?.platforms  ?? [],
    dismissed:  saved?.preferences?.dismissed  ?? [],
    subgenres:  saved?.preferences?.subgenres  ?? [],
    vibes:      saved?.preferences?.vibes      ?? [],
  }));

  const [library, setLibrary] = useState(() =>
    Array.isArray(saved?.library) ? dedupeLibrary(saved.library) : []
  );

  const toProfileList = (arr, single) => (Array.isArray(arr) ? arr : single ? [single] : []);
  const [steamProfiles, setSteamProfiles] = useState(() => toProfileList(saved?.steamProfiles, saved?.steamProfile));
  const [gogProfiles, setGogProfiles]     = useState(() => toProfileList(saved?.gogProfiles, saved?.gogProfile));
  const [xboxProfiles, setXboxProfiles]   = useState(() => toProfileList(saved?.xboxProfiles, saved?.xboxProfile));
  const [storefrontGame, setStorefrontGame] = useState(null);

  // recs from gemini, plus archived past picks
  const [aiRecs, setAiRecs]           = useState(() => saved?.aiRecs ?? []);
  const [pastRecs, setPastRecs]       = useState(() => Array.isArray(saved?.pastRecs) ? saved.pastRecs : []);
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiError, setAiError]         = useState("");
  const [aiLastRun, setAiLastRun]     = useState(() => saved?.aiLastRun ?? null);

  const [dbSyncedFor, setDbSyncedFor] = useState(null);

  // cloud sync is strictly for authenticated Clerk users; guests persist locally
  const syncKey = auth.isSignedIn && auth.userId ? auth.userId : null;

  // persist to localStorage immediately; debounce authenticated DB writes until initial sync completes
  useEffect(() => {
    saveState({ preferences, library, steamProfiles, gogProfiles, xboxProfiles, aiRecs, pastRecs, aiLastRun });
    if (!syncKey || dbSyncedFor !== syncKey) return;
    const timer = setTimeout(async () => {
      try {
        const token = await auth.getToken();
        if (!token) return;
        await fetch("/api/user", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ library, preferences, steamProfiles, gogProfiles, xboxProfiles }),
        });
      } catch { /* ignore */ }
    }, 800);
    return () => clearTimeout(timer);
  }, [preferences, library, steamProfiles, gogProfiles, xboxProfiles, aiRecs, pastRecs, aiLastRun, dbSyncedFor, syncKey, auth]);

  // sync from DB whenever a Clerk user signs in
  useEffect(() => {
    if (!auth.isLoaded) return;
    if (!syncKey) {
      setDbSyncedFor(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await auth.getToken();
        if (!token || cancelled) return;
        const r = await fetch("/api/user", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok || cancelled) return;
        const data = await r.json();
        if (cancelled) return;
        if (Array.isArray(data.steamProfiles) && data.steamProfiles.length && steamProfiles.length === 0) {
          setSteamProfiles(data.steamProfiles);
        }
        if (Array.isArray(data.gogProfiles) && data.gogProfiles.length && gogProfiles.length === 0) {
          setGogProfiles(data.gogProfiles);
        }
        if (Array.isArray(data.xboxProfiles) && data.xboxProfiles.length && xboxProfiles.length === 0) {
          setXboxProfiles(data.xboxProfiles);
        }

        const { library: dbLibrary, preferences: dbPrefs } = data;
        if (Array.isArray(dbLibrary) && dbLibrary.length > 0) {
          setLibrary((prev) => dedupeLibrary([...prev, ...dbLibrary]));
        }
        if (dbPrefs && (dbPrefs.genreSlugs?.length || dbPrefs.playStyles?.length || dbPrefs.platforms?.length || dbPrefs.dismissed?.length || dbPrefs.subgenres?.length || dbPrefs.vibes?.length)) {
          setPreferences((prev) => ({
            genreSlugs: prev.genreSlugs.length ? prev.genreSlugs : (dbPrefs.genreSlugs ?? []),
            playStyles: prev.playStyles.length ? prev.playStyles : (dbPrefs.playStyles ?? []),
            platforms:  prev.platforms.length  ? prev.platforms  : (dbPrefs.platforms  ?? []),
            dismissed:  [...new Set([...(prev.dismissed ?? []), ...(dbPrefs.dismissed ?? [])])],
            subgenres:  prev.subgenres.length  ? prev.subgenres  : (dbPrefs.subgenres  ?? []),
            vibes:      prev.vibes.length      ? prev.vibes      : (dbPrefs.vibes      ?? []),
          }));
        }
      } catch { /* ignore */ }
      finally {
        if (!cancelled) setDbSyncedFor(syncKey);
      }
    })();
    return () => { cancelled = true; };
  }, [syncKey, auth.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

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
      const prompt = buildRecommendationPrompt(library, preferences, [...aiRecs, ...pastRecs], steamProfiles.length > 0);
      const raw = await askGemini(prompt);

      // gemini sometimes wraps the json in ``` blocks, strip those out
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const excludedCanonical = new Set([
        ...library.map((g) => canonicalTitle(g.title)),
        ...(preferences.dismissed ?? []).map((t) => canonicalTitle(t)),
      ]);
      const suggestions = (Array.isArray(parsed) ? parsed : [])
        .filter((s) => s?.title && !excludedCanonical.has(canonicalTitle(s.title)));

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

      // archive previous active picks into pastRecs before replacing
      if (aiRecs.length > 0) {
        const dismissedKeys = new Set((preferences.dismissed ?? []).map((t) => canonicalTitle(t)));
        setPastRecs((prev) => {
          const seen = new Set();
          const merged = [];
          for (const item of [...aiRecs, ...prev]) {
            const key = canonicalTitle(item.title);
            if (!key || seen.has(key) || dismissedKeys.has(key)) continue;
            seen.add(key);
            merged.push(item);
          }
          return merged.slice(0, 40);
        });
      }

      setAiRecs(enriched);
      setAiLastRun(new Date().toISOString());
    } catch (e) {
      setAiError(e.message || "AI recommendation failed.");
    } finally {
      setAiLoading(false);
    }
  }

  function dismissRec(rec) {
    const key = canonicalTitle(rec.title);
    setAiRecs((prev) => prev.filter((r) => canonicalTitle(r.title) !== key));
    setPastRecs((prev) => prev.filter((r) => canonicalTitle(r.title) !== key));
    setPreferences((p) => {
      const list = p.dismissed ?? [];
      if (list.some((t) => canonicalTitle(t) === key)) return p;
      return { ...p, dismissed: [rec.title, ...list] };
    });
  }

  function restoreDismissed(title) {
    const key = canonicalTitle(title);
    setPreferences((p) => ({
      ...p,
      dismissed: (p.dismissed ?? []).filter((t) => canonicalTitle(t) !== key),
    }));
  }

  function clearDismissed() {
    setPreferences((p) => ({ ...p, dismissed: [] }));
  }

  function clearPastRecs() {
    setPastRecs([]);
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
            (entry.source === "gog" || entry.source === "xbox" ? (entry.background || rawgData?.background_image) : null) ??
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

  async function addSteamGamesToLibrary(steamGames, steamId) {
    const accountKey = `steam:${steamId || "default"}`;
    const existingKeys = new Set(library.map((x) => libraryEntryKey(x)));
    const incoming = dedupeLibrary(
      steamGames.map((g) => {
        const hrs = Math.round((g.playtime_forever ?? 0) / 60);
        const lastPlayed = g.rtime_last_played ? new Date(g.rtime_last_played * 1000).toISOString() : null;
        return {
          id: uid(), rawgId: null, title: g.name,
          background: steamHeaderUrl(g.appid), genres: [],
          hours: hrs,
          accountHours: { [accountKey]: hrs },
          rating: 0, source: "steam", sources: ["steam"], appid: g.appid,
          lastPlayed, enriched: false,
        };
      })
    );
    if (!incoming.length) return;
    // Tag any legacy steam entries with the first connected Steam ID before merging so hours sum across multiple accounts
    const primarySteamKey = steamProfiles[0]?.steamid ? `steam:${steamProfiles[0].steamid}` : null;
    setLibrary((prev) => {
      const normalized = prev.map((g) =>
        g.source === "steam" && !g.accountHours && primarySteamKey
          ? { ...g, accountHours: { [primarySteamKey]: g.hours ?? 0 } }
          : g
      );
      return dedupeLibrary([...normalized, ...incoming]);
    });
    const newEntries = incoming.filter((g) => !existingKeys.has(libraryEntryKey(g)));
    if (newEntries.length) await enrichEntries(newEntries);
  }

  async function addExternalGamesToLibrary(externalGames, source, accountId) {
    const accountKey = `${source}:${accountId || "default"}`;
    const existingKeys = new Set(library.map((x) => libraryEntryKey(x)));
    const incoming = dedupeLibrary(
      externalGames.map((g) => {
        const hrs = Number(g.hours) || 0;
        return {
          id: uid(),
          rawgId: null,
          title: g.name,
          background: g.background || null,
          genres: [],
          hours: hrs,
          accountHours: { [accountKey]: hrs },
          rating: 0,
          source,
          sources: [source],
          appid: null,
          storeUrl: g.storeUrl || null,
          lastPlayed: g.lastPlayed || null,
          enriched: false,
        };
      })
    );
    if (!incoming.length) return;
    setLibrary((prev) => dedupeLibrary([...prev, ...incoming]));
    const newEntries = incoming.filter((g) => !existingKeys.has(libraryEntryKey(g)));
    if (newEntries.length) await enrichEntries(newEntries);
  }

  async function enrichUnclassified() {
    const needsMatch = library.filter(
      (g) => (g.source === "steam" || g.source === "gog" || g.source === "xbox") && (!g.genres || g.genres.length === 0)
    );
    await enrichEntries(needsMatch);
  }

  async function refreshSteamCovers() {
    const steamEntries = library.filter((g) => g.source === "steam" && g.appid);
    await enrichEntries(steamEntries, { forceRefreshArt: true });
  }

  const rateGame = useCallback((id, rating) => {
    setLibrary((prev) => prev.map((g) => g.id === id ? { ...g, rating } : g));
  }, []);
  const removeGame = useCallback((id) => {
    setLibrary((prev) => prev.filter((g) => g.id !== id));
  }, []);
  const updateHours = useCallback((id, hours) => {
    setLibrary((prev) => prev.map((g) => g.id === id ? { ...g, hours: Number(hours) || 0 } : g));
  }, []);
  const pruneOldGames = useCallback((years) => {
    setLibrary((prev) => prev.filter((g) => g.rating > 0 || !isOlderThanYears(g, years)));
  }, []);

  const totalHours      = useMemo(() => library.reduce((s, g) => s + (g.hours || 0), 0), [library]);
  const steamGamesCount = useMemo(() => library.filter((g) => g.source === "steam").length, [library]);
  const gogGamesCount   = useMemo(() => library.filter((g) => g.source === "gog").length, [library]);
  const xboxGamesCount  = useMemo(() => library.filter((g) => g.source === "xbox").length, [library]);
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
              AI-Powered · Steam, GOG &amp; Xbox
              {steamProfiles.length > 0 && (
                <span className="text-blue-400">
                  {" "}· {steamProfiles[0].name}{steamProfiles.length > 1 ? ` +${steamProfiles.length - 1}` : ""}
                </span>
              )}
              {" "}· {library.length} games · {ratedCount} rated
            </p>
          </div>
          <div className="flex items-center gap-3">
            {auth.enabled && (
              <>
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white/80 hover:text-white transition">
                      Sign In
                    </button>
                  </SignInButton>
                  <SignUpButton mode="modal">
                    <button className="rounded-xl bg-purple-600 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-semibold text-white transition">
                      Sign Up
                    </button>
                  </SignUpButton>
                </Show>
                <Show when="signed-in">
                  <UserButton />
                </Show>
              </>
            )}
          </div>
        </div>

        {/* tab switcher */}
        <div className="mt-6 rounded-2xl bg-white/[0.04] border border-white/10 p-1.5 flex gap-1 backdrop-blur-xl">
          {[
            { id: "recommendations", label: "AI Picks", icon: Icons.sparkles("w-4 h-4") },
            { id: "preferences",     label: "Preferences", icon: Icons.sliders("w-4 h-4") },
            { id: "library",         label: `Library`, badge: library.length, icon: Icons.library("w-4 h-4") },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={["flex-1 rounded-xl py-2.5 text-sm font-medium transition px-3 min-w-0 flex items-center justify-center gap-2",
                  active
                    ? "bg-purple-600/25 text-white border border-purple-400/30 shadow-sm shadow-purple-950/50"
                    : "text-white/55 hover:bg-white/5 hover:text-white border border-transparent"].join(" ")}
              >
                <span className={active ? "text-purple-300" : "text-white/40"}>{t.icon}</span>
                <span className="truncate">{t.label}</span>
                {t.badge !== undefined && (
                  <span className={["text-[11px] px-1.5 py-0.5 rounded-md font-semibold",
                    active ? "bg-purple-400/20 text-purple-200" : "bg-white/5 text-white/40"].join(" ")}
                  >{t.badge}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* active tab content */}
        <div className="mt-6 rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/10 p-6 shadow-2xl shadow-black/40">
          {tab === "recommendations" && (
            <AiRecommendationsTab
              recs={aiRecs} pastRecs={pastRecs} dismissed={preferences.dismissed ?? []}
              loading={aiLoading} error={aiError}
              lastRun={aiLastRun} library={library} ratedCount={ratedCount}
              libraryIds={libraryIds}
              onGenerate={generateAiRecs}
              onAddToLibrary={addToLibrary}
              onDismiss={dismissRec}
              onRestoreDismissed={restoreDismissed}
              onClearDismissed={clearDismissed}
              onClearPastRecs={clearPastRecs}
              onOpenStorefront={setStorefrontGame}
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
              steamProfiles={steamProfiles} setSteamProfiles={setSteamProfiles}
              gogProfiles={gogProfiles} setGogProfiles={setGogProfiles}
              xboxProfiles={xboxProfiles} setXboxProfiles={setXboxProfiles}
              onImportSteam={addSteamGamesToLibrary}
              onImportGog={(games, username) => addExternalGamesToLibrary(games, "gog", username)}
              onImportXbox={(games, xuid) => addExternalGamesToLibrary(games, "xbox", xuid)}
              steamGamesCount={steamGamesCount}
              gogGamesCount={gogGamesCount}
              xboxGamesCount={xboxGamesCount}
              onEnrichUnclassified={enrichUnclassified}
              onRefreshCovers={refreshSteamCovers}
              onPruneOldGames={pruneOldGames}
            />
          )}
        </div>

        <p className="mt-8 text-center text-xs text-white/30">
          AI by Google Gemini · Game data from Steam, Xbox, GOG &amp; RAWG
        </p>
      </div>

      <StorefrontModal game={storefrontGame} onClose={() => setStorefrontGame(null)} />
    </div>
  );
}

// ai picks tab
function AiRecommendationsTab({
  recs, pastRecs, dismissed, loading, error, lastRun, library, ratedCount,
  libraryIds, onGenerate, onAddToLibrary, onDismiss, onRestoreDismissed,
  onClearDismissed, onClearPastRecs, onOpenStorefront, onGoLibrary,
}) {
  const [drawer, setDrawer] = useState(null); // null | "past" | "dismissed"
  const hasLibrary = library.length > 0;
  const timeAgo = lastRun ? formatTimeAgo(lastRun) : null;
  const libraryTitles = useMemo(() => new Set(library.map((g) => canonicalTitle(g.title))), [library]);
  const isInLibrary = (rec) =>
    (rec.rawgData && libraryIds.has(String(rec.rawgData.id))) || libraryTitles.has(canonicalTitle(rec.title));

  return (
    <div>
      {/* title + generate button */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <span className="text-purple-400">{Icons.sparkles("w-5 h-5")}</span>
            AI Game Recommendations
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
            <>{Icons.refresh("w-4 h-4 animate-spin")} Thinking…</>
          ) : recs.length > 0 ? (
            <>{Icons.refresh("w-4 h-4")} Regenerate</>
          ) : (
            <>{Icons.sparkles("w-4 h-4")} Generate</>
          )}
        </button>
      </div>

      {/* empty state when library is empty */}
      {!hasLibrary && (
        <div className="mt-6 rounded-2xl bg-black/20 border border-white/10 p-10 text-center">
          <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-white/5 border border-white/10 grid place-items-center text-white/40">
            {Icons.library("w-6 h-6")}
          </div>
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
                inLibrary={isInLibrary(rec)}
                onAdd={() => onAddToLibrary(rec.rawgData
                  ? { ...rec.rawgData, name: rec.title }
                  : { id: rec.appid || uid(), name: rec.title, background_image: rec.steamHeader || null, genres: rec.steamGenres ?? [] }
                )}
                onDismiss={() => onDismiss(rec)}
                onOpenStorefront={() => onOpenStorefront(rec)}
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
              Tip: Rate some games in your Library first for much better results
            </p>
          )}
        </div>
      )}

      {/* collapsible Past Picks & Dismissed drawer */}
      {(pastRecs.length > 0 || dismissed.length > 0) && (
        <div className="mt-6 pt-5 border-t border-white/10">
          <div className="flex items-center gap-2 flex-wrap">
            {pastRecs.length > 0 && (
              <button
                onClick={() => setDrawer((d) => d === "past" ? null : "past")}
                className={["text-xs px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5",
                  drawer === "past" ? "bg-white/10 border-white/20 text-white" : "border-white/10 text-white/50 hover:text-white"].join(" ")}
              >
                Past Picks ({pastRecs.length})
                <span className={["transition-transform", drawer === "past" ? "rotate-180" : ""].join(" ")}>
                  {Icons.chevronDown("w-3.5 h-3.5")}
                </span>
              </button>
            )}
            {dismissed.length > 0 && (
              <button
                onClick={() => setDrawer((d) => d === "dismissed" ? null : "dismissed")}
                className={["text-xs px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5",
                  drawer === "dismissed" ? "bg-white/10 border-white/20 text-white" : "border-white/10 text-white/50 hover:text-white"].join(" ")}
              >
                {Icons.thumbsDown("w-3 h-3")}
                Dismissed ({dismissed.length})
                <span className={["transition-transform", drawer === "dismissed" ? "rotate-180" : ""].join(" ")}>
                  {Icons.chevronDown("w-3.5 h-3.5")}
                </span>
              </button>
            )}
          </div>

          {drawer === "past" && pastRecs.length > 0 && (
            <div className="mt-3 rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs text-white/40">Previously generated recommendations</span>
                <button onClick={onClearPastRecs} className="text-xs text-white/30 hover:text-red-400 transition">Clear history</button>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {pastRecs.map((rec) => {
                  const owned = isInLibrary(rec);
                  return (
                    <div key={rec.id} className="flex items-center gap-3 rounded-lg bg-white/[0.03] border border-white/5 px-2.5 py-2">
                      <button onClick={() => onOpenStorefront(rec)} className="shrink-0 text-left">
                        <GameImage
                          src={rec.steamHeader || (rec.appid ? steamHeaderUrl(rec.appid) : rec.rawgData?.background_image)}
                          appid={rec.appid}
                          fallbackSrc={rec.rawgData?.background_image}
                          alt={rec.title}
                          className="h-9 w-20 rounded object-cover hover:opacity-85 transition"
                          placeholderClassName="h-9 w-20 rounded bg-white/5 flex items-center justify-center"
                        />
                      </button>
                      <div className="flex-1 min-w-0">
                        <button onClick={() => onOpenStorefront(rec)} className="text-sm font-medium truncate block text-left hover:text-purple-300 transition w-full">
                          {rec.title}
                        </button>
                        {rec.tags?.length > 0 && (
                          <div className="text-[11px] text-white/35 truncate">{rec.tags.slice(0, 3).join(" · ")}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onDismiss(rec)}
                          title="Not interested"
                          className="p-1.5 rounded-lg border border-white/10 text-white/35 hover:text-red-400 hover:border-red-500/30 transition"
                        >{Icons.thumbsDown("w-3.5 h-3.5")}</button>
                        <button
                          onClick={() => onAddToLibrary(rec.rawgData
                            ? { ...rec.rawgData, name: rec.title }
                            : { id: rec.appid || uid(), name: rec.title, background_image: rec.steamHeader || null, genres: rec.steamGenres ?? [] }
                          )}
                          disabled={owned}
                          className={["rounded-lg text-xs px-2.5 py-1 font-semibold transition border",
                            owned ? "bg-white/5 border-white/10 text-white/30 cursor-default" : "bg-purple-600/80 hover:bg-purple-500 border-purple-500/50 text-white"].join(" ")}
                        >{owned ? "✓" : "+ Add"}</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {drawer === "dismissed" && dismissed.length > 0 && (
            <div className="mt-3 rounded-xl bg-black/25 border border-white/10 p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-white/40">Gemini won't recommend these again — click × to undo</span>
                <button onClick={onClearDismissed} className="text-xs text-white/30 hover:text-red-400 transition">Clear all</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {dismissed.map((title) => (
                  <span key={title} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/60">
                    {title}
                    <button onClick={() => onRestoreDismissed(title)} title="Undo dismiss" className="text-white/30 hover:text-white transition">✕</button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AiRecCard({ rec, inLibrary, onAdd, onDismiss, onOpenStorefront }) {
  const [expanded, setExpanded] = useState(false);
  const g = rec.rawgData;
  const score = g?.metacritic;
  const scoreColor = score >= 75 ? "text-green-400" : score >= 50 ? "text-yellow-400" : "text-red-400";

  const genreLabels = g?.genres?.length
    ? g.genres.slice(0, 3).map((x) => x.name)
    : (rec.steamGenres ?? []).slice(0, 3).map((slug) =>
        slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
      );

  return (
    <div className="group rounded-2xl bg-black/30 border border-white/10 overflow-hidden hover:border-white/20 transition">
      <div className="flex flex-col sm:flex-row sm:items-center gap-0 sm:gap-4 sm:p-4">
        {/* thumbnail, opens storefront chooser */}
        <button
          onClick={onOpenStorefront}
          title="Choose storefront"
          className="relative w-full sm:w-56 aspect-[460/215] shrink-0 overflow-hidden sm:rounded-xl cursor-pointer text-left"
        >
          <GameImage
            src={rec.steamHeader || (rec.appid ? steamHeaderUrl(rec.appid) : g?.background_image)}
            appid={rec.appid}
            fallbackSrc={g?.background_image}
            alt={rec.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            placeholderClassName="w-full h-full bg-white/5 flex items-center justify-center text-3xl"
          />
        </button>

        {/* title, genres, reason, tags */}
        <div className="flex-1 p-4 sm:p-0 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <button
                onClick={onOpenStorefront}
                className="font-bold text-base leading-tight hover:text-purple-300 transition text-left cursor-pointer"
              >{rec.title}</button>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {genreLabels.length > 0 && <span className="text-xs text-white/40">{genreLabels.join(" · ")}</span>}
                {rec.confidence === "high" && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 border border-green-400/30 text-green-300">Strong match</span>
                )}
                {score && <span className={`text-xs font-bold ${scoreColor}`}>MC {score}</span>}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={onDismiss}
                title="Not interested — hide and don't recommend again"
                className="p-1.5 rounded-lg border border-white/10 bg-white/[0.03] text-white/40 hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10 transition"
              >{Icons.thumbsDown("w-3.5 h-3.5")}</button>
              <button
                onClick={onAdd} disabled={inLibrary}
                className={["rounded-lg text-xs px-3 py-1.5 font-semibold transition border",
                  inLibrary ? "bg-white/5 border-white/10 text-white/30 cursor-default" : "bg-purple-600/80 hover:bg-purple-500 border-purple-500/50 text-white"].join(" ")}
              >{inLibrary ? "✓ In Library" : "+ Add"}</button>
            </div>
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

// genre + play style + vibe preferences tab
function PreferencesTab({ preferences, setPreferences, rawgGenres, genresLoaded }) {
  const [expandedGenre, setExpandedGenre] = useState(null);

  function toggleGenre(slug) {
    setPreferences((p) => {
      const exists = p.genreSlugs.includes(slug);
      return { ...p, genreSlugs: exists ? p.genreSlugs.filter((x) => x !== slug) : [...p.genreSlugs, slug] };
    });
  }
  function toggleSubgenre(sub) {
    setPreferences((p) => {
      const list = p.subgenres ?? [];
      const exists = list.includes(sub);
      return { ...p, subgenres: exists ? list.filter((x) => x !== sub) : [...list, sub] };
    });
  }
  function toggleVibe(vibe) {
    setPreferences((p) => {
      const list = p.vibes ?? [];
      const exists = list.includes(vibe);
      return { ...p, vibes: exists ? list.filter((x) => x !== vibe) : [...list, vibe] };
    });
  }
  function toggleStyle(id) {
    setPreferences((p) => {
      const exists = p.playStyles.includes(id);
      return { ...p, playStyles: exists ? p.playStyles.filter((x) => x !== id) : [...p.playStyles, id] };
    });
  }
  function togglePlatform(id) {
    setPreferences((p) => {
      const list = p.platforms ?? [];
      const exists = list.includes(id);
      return { ...p, platforms: exists ? list.filter((x) => x !== id) : [...list, id] };
    });
  }

  const expandedGenreObj = rawgGenres.find((g) => g.slug === expandedGenre);
  const expandedSubs = expandedGenre ? (GENRE_SUBGENRES[expandedGenre] ?? []) : [];

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-purple-600/10 border border-purple-500/20 px-4 py-3 text-sm text-purple-300">
        These preferences are sent to Gemini as additional context. The AI primarily learns from your rated games — so the more you rate, the better the recommendations.
      </div>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Favourite Genres</h3>
        <p className="text-sm text-white/50 mt-0.5">Click a genre to select all of it, or click the arrow to pick specific subgenres</p>
        {!genresLoaded ? (
          <div className="mt-3 flex gap-2 flex-wrap">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="h-6 w-16 rounded-full bg-white/5 animate-pulse" />)}</div>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {rawgGenres.map((g) => {
                const subs = GENRE_SUBGENRES[g.slug] ?? [];
                const activeSubs = subs.filter((s) => (preferences.subgenres ?? []).includes(s));
                const active = preferences.genreSlugs.includes(g.slug);
                const hasAny = active || activeSubs.length > 0;
                const isOpen = expandedGenre === g.slug;
                return (
                  <div key={g.slug}
                    className={["inline-flex items-center rounded-full border transition overflow-hidden",
                      hasAny ? "bg-purple-600 border-purple-500 text-white" : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10"].join(" ")}
                  >
                    <button onClick={() => toggleGenre(g.slug)}
                      className={["text-xs py-1.5 transition", subs.length ? "pl-3 pr-1.5" : "px-3", hasAny ? "font-semibold" : ""].join(" ")}
                    >
                      {g.name}
                      {activeSubs.length > 0 && (
                        <span className="ml-1 text-[10px] opacity-80">({activeSubs.length})</span>
                      )}
                    </button>
                    {subs.length > 0 && (
                      <button
                        onClick={() => setExpandedGenre(isOpen ? null : g.slug)}
                        title={`Specify ${g.name} subgenres`}
                        className={["pr-2.5 pl-1 py-1.5 border-l transition",
                          hasAny ? "border-white/20 hover:bg-purple-500/50" : "border-white/10 hover:bg-white/10"].join(" ")}
                      >
                        <span className={["block transition-transform", isOpen ? "rotate-180" : ""].join(" ")}>
                          {Icons.chevronDown("w-3 h-3")}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {expandedGenreObj && expandedSubs.length > 0 && (
              <div className="mt-3 rounded-xl bg-black/30 border border-white/10 p-3.5">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-medium text-white/70">{expandedGenreObj.name} subgenres</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleGenre(expandedGenreObj.slug)}
                      className={["text-[11px] px-2.5 py-0.5 rounded-full border transition",
                        preferences.genreSlugs.includes(expandedGenreObj.slug)
                          ? "bg-purple-600 border-purple-500 text-white font-semibold"
                          : "border-white/15 text-white/50 hover:text-white"].join(" ")}
                    >
                      {preferences.genreSlugs.includes(expandedGenreObj.slug) ? `✓ All ${expandedGenreObj.name}` : `All ${expandedGenreObj.name}`}
                    </button>
                    <button onClick={() => setExpandedGenre(null)} className="text-xs text-white/30 hover:text-white transition">✕</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {expandedSubs.map((sub) => {
                    const active = (preferences.subgenres ?? []).includes(sub);
                    return (
                      <button key={sub} onClick={() => toggleSubgenre(sub)}
                        className={["text-xs px-2.5 py-1 rounded-full border transition",
                          active ? "bg-purple-500/80 border-purple-400 text-white font-medium" : "bg-white/5 border-white/10 text-white/55 hover:text-white hover:bg-white/10"].join(" ")}
                      >{sub}</button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </section>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Vibe &amp; Pacing</h3>
        <p className="text-sm text-white/50 mt-0.5">What kind of feel or length are you in the mood for?</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {VIBES.map((vibe) => {
            const active = (preferences.vibes ?? []).includes(vibe);
            return (
              <button key={vibe} onClick={() => toggleVibe(vibe)}
                className={["text-xs px-3 py-1.5 rounded-full border transition",
                  active ? "bg-purple-600 border-purple-500 text-white font-semibold" : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10"].join(" ")}
              >{vibe}</button>
            );
          })}
        </div>
      </section>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Platforms</h3>
        <p className="text-sm text-white/50 mt-0.5">
          Choose which platforms you want recommendations for — if left blank and you have Steam games, recommendations automatically filter to Steam &amp; Epic (PC)
        </p>
        <div className="mt-3 flex gap-2.5 flex-wrap">
          {PLATFORMS.map((pl) => {
            const active = (preferences.platforms ?? []).includes(pl.id);
            return (
              <button key={pl.id} onClick={() => togglePlatform(pl.id)}
                className={["px-4 py-2 rounded-xl border text-sm transition flex items-center gap-2",
                  active ? "bg-purple-600 border-purple-500 text-white font-semibold" : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10"].join(" ")}
              >
                {pl.id === "steam" && Icons.steam("w-4 h-4")}
                {pl.id === "epic" && Icons.epic("w-4 h-4")}
                {pl.id === "ps5" && Icons.playstation("w-4 h-4")}
                {pl.id === "xbox" && Icons.xbox("w-4 h-4")}
                {pl.id === "switch" && Icons.nintendo("w-4 h-4")}
                {pl.label}
              </button>
            );
          })}
        </div>
      </section>
      <section className="rounded-2xl bg-black/20 border border-white/10 p-5">
        <h3 className="font-semibold">Play Style</h3>
        <p className="text-sm text-white/50 mt-0.5">How do you prefer to play?</p>
        <div className="mt-3 flex gap-3 flex-wrap">
          {PLAY_STYLES.map((ps) => {
            const active = preferences.playStyles.includes(ps.id);
            return (
              <button key={ps.id} onClick={() => toggleStyle(ps.id)}
                className={["px-4 py-2 rounded-xl border text-sm transition flex items-center gap-2",
                  active ? "bg-purple-600 border-purple-500 text-white font-semibold" : "bg-white/5 border-white/10 text-white/60 hover:text-white"].join(" ")}
              >{Icons[ps.icon]("w-4 h-4")} {ps.label}</button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// library tab — search, sort, platform imports
function LibraryTab({
  library, totalHours, ratedCount, libraryIds, onAdd, onRate, onRemove, onHours,
  steamProfiles, setSteamProfiles, gogProfiles, setGogProfiles, xboxProfiles, setXboxProfiles,
  onImportSteam, onImportGog, onImportXbox,
  steamGamesCount, gogGamesCount, xboxGamesCount,
  onEnrichUnclassified, onRefreshCovers, onPruneOldGames,
}) {
  const [query, setQuery]             = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching]     = useState(false);
  const [refreshingArt, setRefreshingArt] = useState(false);
  const [filterRated, setFilterRated]     = useState(false);
  const [filterSource, setFilterSource]   = useState("all");
  const [libraryFilter, setLibraryFilter] = useState("");
  const [sortBy, setSortBy]               = useState("recent");
  const [pruneYears, setPruneYears]       = useState(5);
  const [visibleLimit, setVisibleLimit]   = useState(40);
  const debounceRef                       = useRef(null);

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
    let items = library;
    if (filterSource !== "all") items = items.filter((g) => g.source === filterSource);
    if (filterRated) items = items.filter((g) => g.rating > 0);
    if (libraryFilter.trim()) {
      const q = libraryFilter.trim().toLowerCase();
      items = items.filter((g) => g.title.toLowerCase().includes(q));
    }
    if (sortBy === "hours")  items = [...items].sort((a, b) => b.hours - a.hours);
    else if (sortBy === "rating") items = [...items].sort((a, b) => b.rating - a.rating);
    else if (sortBy === "title")  items = [...items].sort((a, b) => a.title.localeCompare(b.title));
    return items;
  }, [library, filterSource, filterRated, libraryFilter, sortBy]);

  const displayed = useMemo(() => visible.slice(0, visibleLimit), [visible, visibleLimit]);
  const remainingCount = visible.length - displayed.length;

  const hasAnyLastPlayed = useMemo(() => library.some((g) => Boolean(g.lastPlayed)), [library]);
  const oldGamesCount = useMemo(
    () => library.filter((g) => g.rating === 0 && isOlderThanYears(g, pruneYears)).length,
    [library, pruneYears]
  );

  return (
    <div className="space-y-5">
      <PlatformConnectionsCard
        steamProfiles={steamProfiles} setSteamProfiles={setSteamProfiles}
        gogProfiles={gogProfiles} setGogProfiles={setGogProfiles}
        xboxProfiles={xboxProfiles} setXboxProfiles={setXboxProfiles}
        onImportSteam={onImportSteam}
        onImportGog={onImportGog}
        onImportXbox={onImportXbox}
        steamCount={steamGamesCount}
        gogCount={gogGamesCount}
        xboxCount={xboxGamesCount}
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
            {hasAnyLastPlayed && (
              <div
                className="inline-flex items-center rounded-lg border border-white/10 bg-black/30 overflow-hidden"
                title="Remove unrated games not played past this many years"
              >
                <select
                  value={pruneYears}
                  onChange={(e) => setPruneYears(Number(e.target.value))}
                  className="text-xs bg-transparent px-2 py-1.5 outline-none text-white/70"
                >
                  {PRUNE_YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y} className="bg-zinc-900">{y}y+</option>
                  ))}
                </select>
                <button
                  disabled={oldGamesCount === 0}
                  onClick={() => {
                    if (window.confirm(`Remove ${oldGamesCount} unrated game${oldGamesCount !== 1 ? "s" : ""} not played in over ${pruneYears} year${pruneYears !== 1 ? "s" : ""}?`)) {
                      onPruneOldGames(pruneYears);
                    }
                  }}
                  className="text-xs px-2.5 py-1.5 border-l border-white/10 text-red-300 hover:bg-red-500/20 disabled:opacity-35 disabled:cursor-default transition"
                >
                  Remove ({oldGamesCount})
                </button>
              </div>
            )}
            {steamGamesCount > 0 && (
              <button onClick={handleRefreshCovers} disabled={refreshingArt}
                className="text-xs px-3 py-1.5 rounded-lg border border-white/10 text-white/55 hover:text-white disabled:opacity-40 transition flex items-center gap-1.5"
              >{Icons.image("w-3.5 h-3.5")} {refreshingArt ? "Refreshing…" : "Refresh Covers"}</button>
            )}
            <button onClick={() => setFilterRated((v) => !v)}
              className={["text-xs px-3 py-1.5 rounded-lg border transition flex items-center gap-1.5",
                filterRated ? "bg-purple-600/30 border-purple-500/50 text-purple-300" : "border-white/10 text-white/55 hover:text-white"].join(" ")}
            >{Icons.star("w-3.5 h-3.5 text-amber-400")} Rated only</button>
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
        {/* quick filter bar for large libraries */}
        {library.length > 10 && (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <input
              value={libraryFilter}
              onChange={(e) => { setLibraryFilter(e.target.value); setVisibleLimit(40); }}
              placeholder="Filter your library…"
              className="flex-1 min-w-44 rounded-lg bg-black/40 border border-white/10 px-3 py-1.5 text-xs outline-none placeholder:text-white/30"
            />
            <div className="flex items-center gap-1">
              {[
                { id: "all", label: "All" },
                ...(steamGamesCount > 0 ? [{ id: "steam", label: `Steam (${steamGamesCount})` }] : []),
                ...(gogGamesCount > 0 ? [{ id: "gog", label: `GOG (${gogGamesCount})` }] : []),
                ...(xboxGamesCount > 0 ? [{ id: "xbox", label: `Xbox (${xboxGamesCount})` }] : []),
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setFilterSource(p.id); setVisibleLimit(40); }}
                  className={["text-[11px] px-2.5 py-1 rounded-lg border transition",
                    filterSource === p.id
                      ? "bg-white/10 border-white/20 text-white font-semibold"
                      : "border-white/10 text-white/45 hover:text-white"].join(" ")}
                >{p.label}</button>
              ))}
            </div>
          </div>
        )}
        {visible.length === 0 ? (
          <div className="mt-6 text-center text-white/40 text-sm py-8">
            {library.length === 0 ? "Add games using the search above or connect Steam." : "No games match filter."}
          </div>
        ) : (
          <>
            <div className="mt-4 space-y-2">
              {displayed.map((g) => <LibraryItem key={g.id} game={g} onRate={onRate} onRemove={onRemove} onHours={onHours} />)}
            </div>
            {remainingCount > 0 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={() => setVisibleLimit((n) => n + 60)}
                  className="rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-xs font-semibold text-white/75 hover:text-white transition"
                >
                  Load more ({remainingCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

// connected platforms card (multi-account Steam, GOG, Xbox)
function PlatformConnectionsCard({
  steamProfiles, setSteamProfiles,
  gogProfiles, setGogProfiles,
  xboxProfiles, setXboxProfiles,
  onImportSteam, onImportGog, onImportXbox,
  steamCount, gogCount, xboxCount,
}) {
  const [active, setActive] = useState("steam");

  const tabs = [
    { id: "steam", label: "Steam", count: steamProfiles.length, icon: Icons.steam("w-4 h-4"), accent: "text-blue-400" },
    { id: "gog",   label: "GOG",   count: gogProfiles.length,   icon: Icons.gog("w-4 h-4"),   accent: "text-purple-400" },
    { id: "xbox",  label: "Xbox",  count: xboxProfiles.length,  icon: Icons.xbox("w-4 h-4"),  accent: "text-emerald-400" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        {tabs.map((t) => {
          const isSelected = active === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActive(t.id)}
              className={["px-3.5 py-2 rounded-xl border text-xs font-semibold transition flex items-center gap-2",
                isSelected
                  ? "bg-white/10 border-white/20 text-white"
                  : "bg-black/25 border-white/10 text-white/50 hover:text-white hover:bg-white/5"].join(" ")}
            >
              <span className={t.accent}>{t.icon}</span>
              <span>{t.label}</span>
              {t.count > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-500/20 text-green-300">{t.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {active === "steam" && (
        <SteamConnectCard
          profiles={steamProfiles} setProfiles={setSteamProfiles}
          onImport={onImportSteam} importedCount={steamCount}
        />
      )}
      {active === "gog" && (
        <GogConnectCard
          profiles={gogProfiles} setProfiles={setGogProfiles}
          onImport={onImportGog} importedCount={gogCount}
        />
      )}
      {active === "xbox" && (
        <XboxConnectCard
          profiles={xboxProfiles} setProfiles={setXboxProfiles}
          onImport={onImportXbox} importedCount={xboxCount}
        />
      )}
    </div>
  );
}

// gog multi-account connect + import card
function GogConnectCard({ profiles, setProfiles, onImport, importedCount }) {
  const [username, setUsername]     = useState("");
  const [error, setError]           = useState("");
  const [loading, setLoading]       = useState(false);
  const [syncingUser, setSyncingUser] = useState(null);

  async function fetchGog(user) {
    const r = await fetch(`/api/gog?username=${encodeURIComponent(user)}`);
    const json = await r.json();
    if (!r.ok) throw new Error(json.error || `GOG ${r.status}`);
    return json;
  }

  async function handleConnect() {
    const clean = username.trim().replace(/^https?:\/\/(www\.)?gog\.com\/u\//i, "").replace(/\/.*$/, "");
    if (!clean) { setError("Enter your public GOG username."); return; }
    if (profiles.some((p) => p.username.toLowerCase() === clean.toLowerCase())) {
      setError("That GOG account is already connected.");
      return;
    }
    setLoading(true); setError("");
    try {
      const data = await fetchGog(clean);
      setProfiles((prev) => [...prev, data.profile]);
      setUsername("");
      if (data.games?.length) await onImport(data.games, data.profile.username);
    } catch (e) {
      setError(e.message || "Could not load GOG profile.");
    } finally { setLoading(false); }
  }

  async function handleResync(user) {
    setSyncingUser(user); setError("");
    try {
      const data = await fetchGog(user);
      await onImport(data.games ?? [], user);
    } catch (e) {
      setError(e.message || "GOG sync failed.");
    } finally { setSyncingUser(null); }
  }

  return (
    <div className="rounded-2xl bg-linear-to-br from-purple-900/30 to-purple-950/30 border border-purple-500/20 p-5 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-purple-500/15 border border-purple-400/30 grid place-items-center text-purple-300 shrink-0">
            {Icons.gog("w-6 h-6")}
          </div>
          <div>
            <div className="font-semibold text-sm">GOG Accounts</div>
            <div className="text-xs text-white/50">
              {importedCount > 0 ? `${importedCount} GOG games in library · add multiple accounts` : "Enter your GOG username or profile URL"}
            </div>
          </div>
        </div>
      </div>

      {profiles.length > 0 && (
        <div className="space-y-2">
          {profiles.map((p) => (
            <div key={p.username} className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-black/30 border border-white/10 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-purple-400 text-xs">✓</span>
                <span className="font-medium text-sm truncate">{p.username}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleResync(p.username)} disabled={syncingUser === p.username}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-1.5"
                >{syncingUser === p.username ? "Syncing…" : <>{Icons.refresh("w-3 h-3")} Sync</>}</button>
                <button onClick={() => setProfiles((prev) => prev.filter((x) => x.username !== p.username))} className="text-xs text-white/30 hover:text-red-400 transition">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input value={username} onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConnect()}
          placeholder={profiles.length ? "Add another GOG username…" : "gog.com/u/username  or  username"}
          className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-sm outline-none placeholder:text-white/20"
        />
        <button onClick={handleConnect} disabled={loading}
          className="rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold transition"
        >{loading ? "…" : profiles.length ? "+ Add" : "Connect"}</button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-white/30">Set your GOG profile &amp; games visibility to <strong className="text-white/50">Public</strong> in GOG Privacy Settings.</p>
    </div>
  );
}

// xbox multi-account connect + import card
function XboxConnectCard({ profiles, setProfiles, onImport, importedCount }) {
  const [gamertag, setGamertag]       = useState("");
  const [error, setError]             = useState("");
  const [loading, setLoading]         = useState(false);
  const [syncingXuid, setSyncingXuid] = useState(null);

  async function xboxApi(params) {
    const url = new URL("/api/xbox", window.location.origin);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    const r = await fetch(url.toString());
    const json = await r.json();
    if (!r.ok) throw new Error(json.error || `Xbox ${r.status}`);
    return json;
  }

  async function handleConnect() {
    const gt = gamertag.trim();
    if (!gt) { setError("Enter your Xbox Gamertag."); return; }
    setLoading(true); setError("");
    try {
      const prof = await xboxApi({ action: "profile", gamertag: gt });
      if (profiles.some((p) => p.xuid === prof.xuid)) {
        setError("That Xbox account is already connected.");
        return;
      }
      setProfiles((prev) => [...prev, prof]);
      setGamertag("");
    } catch (e) {
      setError(e.message || "Could not find Xbox Gamertag.");
    } finally { setLoading(false); }
  }

  async function handleImport(prof) {
    setSyncingXuid(prof.xuid); setError("");
    try {
      const data = await xboxApi({ action: "games", xuid: prof.xuid });
      await onImport(data.games ?? [], prof.xuid);
    } catch (e) {
      setError(e.message || "Xbox import failed.");
    } finally { setSyncingXuid(null); }
  }

  return (
    <div className="rounded-2xl bg-linear-to-br from-emerald-900/30 to-emerald-950/30 border border-emerald-500/20 p-5 space-y-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 grid place-items-center text-emerald-300 shrink-0">
          {Icons.xbox("w-6 h-6")}
        </div>
        <div>
          <div className="font-semibold text-sm">Xbox Accounts</div>
          <div className="text-xs text-white/50">
            {importedCount > 0 ? `${importedCount} Xbox games in library · add multiple Gamertags` : "Enter your Xbox Gamertag to import played games"}
          </div>
        </div>
      </div>

      {profiles.length > 0 && (
        <div className="space-y-2">
          {profiles.map((p) => (
            <div key={p.xuid} className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-black/30 border border-white/10 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <XboxAvatar src={p.avatar} alt={p.gamertag} />
                <span className="text-emerald-400 text-xs">✓</span>
                <span className="font-medium text-sm truncate">{p.gamertag}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleImport(p)} disabled={syncingXuid === p.xuid}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 bg-emerald-600/80 hover:bg-emerald-500 text-white flex items-center gap-1.5"
                >{syncingXuid === p.xuid ? "Importing…" : <>{Icons.refresh("w-3 h-3")} Sync Games</>}</button>
                <button onClick={() => setProfiles((prev) => prev.filter((x) => x.xuid !== p.xuid))} className="text-xs text-white/30 hover:text-red-400 transition">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input value={gamertag} onChange={(e) => setGamertag(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConnect()}
          placeholder={profiles.length ? "Add another Xbox Gamertag…" : "Gamertag"}
          className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-sm outline-none placeholder:text-white/20"
        />
        <button onClick={handleConnect} disabled={loading}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold transition"
        >{loading ? "…" : profiles.length ? "+ Add" : "Connect"}</button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-white/30">Ensure your Xbox privacy setting for <strong className="text-white/50">Game &amp; app history</strong> is set to Everyone.</p>
    </div>
  );
}

function XboxAvatar({ src, alt }) {
  const [failed, setFailed] = useState(false);
  const safeSrc = src ? src.replace(/^http:\/\//i, "https://") : null;
  if (!safeSrc || failed) {
    return (
      <div className="h-7 w-7 rounded-full bg-emerald-500/20 border border-emerald-400/40 grid place-items-center text-emerald-300 shrink-0">
        {Icons.xbox("w-4 h-4")}
      </div>
    );
  }
  return (
    <img
      src={safeSrc}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-7 w-7 rounded-full border border-emerald-400/40 object-cover shrink-0"
    />
  );
}

// steam multi-account connect + import card
function SteamConnectCard({ profiles, setProfiles, onImport, importedCount }) {
  const [steamInput, setSteamInput] = useState("");
  const [error, setError]           = useState("");
  const [loading, setLoading]       = useState(false);
  const [syncingId, setSyncingId]   = useState(null);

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
      if (profiles.some((p) => p.steamid === steamid)) {
        setError("That Steam account is already connected.");
        return;
      }
      const prof = await steamProxy({ action: "profile", steamid });
      setProfiles((prev) => [...prev, { ...prof, steamid }]);
      setSteamInput("");
    } catch (e) {
      setError(e.message || "Could not find Steam profile.");
    } finally { setLoading(false); }
  }

  async function handleImport(prof) {
    setSyncingId(prof.steamid); setError("");
    try {
      const data = await steamProxy({ action: "games", steamid: prof.steamid });
      if (data.private) {
        setError(`${prof.name}'s Steam library is private. Set Game Details to Public in Steam Privacy Settings.`);
        return;
      }
      await onImport(data.games ?? [], prof.steamid);
    } catch (e) {
      setError(e.message || "Import failed.");
    } finally { setSyncingId(null); }
  }

  return (
    <div className="rounded-2xl bg-linear-to-br from-blue-900/30 to-blue-950/30 border border-blue-500/20 p-5 space-y-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-blue-500/15 border border-blue-400/30 grid place-items-center text-blue-300 shrink-0">
          {Icons.steam("w-6 h-6")}
        </div>
        <div>
          <div className="font-semibold text-sm">Steam Accounts</div>
          <div className="text-xs text-white/50">
            {importedCount > 0 ? `${importedCount} Steam games in library · playtime combines across accounts` : "Enter your Steam profile URL or 17-digit ID"}
          </div>
        </div>
      </div>

      {profiles.length > 0 && (
        <div className="space-y-2">
          {profiles.map((p) => (
            <div key={p.steamid} className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-black/30 border border-white/10 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {p.avatar && <img src={p.avatar} alt={p.name} className="h-7 w-7 rounded-full border border-blue-400/40" />}
                <span className="text-blue-400 text-xs">✓</span>
                <span className="font-medium text-sm truncate">{p.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleImport(p)} disabled={syncingId === p.steamid}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 bg-blue-600/80 hover:bg-blue-500 text-white flex items-center gap-1.5"
                >{syncingId === p.steamid ? "Importing…" : <>{Icons.refresh("w-3 h-3")} Sync Games</>}</button>
                <button onClick={() => setProfiles((prev) => prev.filter((x) => x.steamid !== p.steamid))} className="text-xs text-white/30 hover:text-red-400 transition">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input value={steamInput} onChange={(e) => setSteamInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleConnect()}
          placeholder={profiles.length ? "Add another Steam URL or 17-digit ID…" : "steamcommunity.com/id/username  or  76561198…"}
          className="flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-sm outline-none placeholder:text-white/20"
        />
        <button onClick={handleConnect} disabled={loading}
          className="rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold transition"
        >{loading ? "…" : profiles.length ? "+ Add" : "Connect"}</button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <p className="text-xs text-white/30">Ensure your Steam profile visibility is set to <strong className="text-white/50">Public</strong>.</p>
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

// single game row in the library (memoized for smooth performance with 500+ games)
const LibraryItem = memo(function LibraryItem({ game, onRate, onRemove, onHours }) {
  const [editing, setEditing] = useState(false);
  const [hoursVal, setHoursVal] = useState(String(game.hours || 0));

  const gameUrl = getLibraryItemUrl(game);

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
            {game.source === "gog" && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-600/30 border border-purple-500/30 text-purple-300 shrink-0">GOG</span>
            )}
            {game.source === "xbox" && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 shrink-0">Xbox</span>
            )}
            {game.isNonGame && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-600/40 border border-zinc-500/30 text-zinc-400 shrink-0">Tool/DLC</span>
            )}
            {game.enriched === false && (!game.genres || game.genres.length === 0) && (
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
              <button onClick={() => { setHoursVal(String(game.hours || 0)); setEditing(true); }} className="hover:text-white/70 transition flex items-center gap-1.5">
                {Icons.clock("w-3.5 h-3.5")} {game.hours || 0}h played
              </button>
            )}
          </div>
        </div>
        <button onClick={() => onRemove(game.id)} className="text-white/20 hover:text-red-400 transition text-sm shrink-0">✕</button>
      </div>
    </div>
  );
});
