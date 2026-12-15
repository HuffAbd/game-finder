<p align="center">
  <img src="public/logo-full.png" alt="Game Finder" height="64" />
</p>

<p align="center">
  <strong>Full-stack AI game recommendation platform for Steam, Xbox, and GOG libraries.</strong>
</p>

<p align="center">
  <a href="https://www.gamefinder.uk/"><strong>Live Site (gamefinder.uk)</strong></a> ·
  <a href="#key-features">Features</a> ·
  <a href="#architecture--security">Architecture &amp; Security</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#local-setup">Local Setup</a>
</p>

---

## Overview

**Game Finder** is a production web application that analyses a player's gaming history across **Steam**, **Xbox**, and **GOG** — combining playtime, 1–5★ ratings, preferred genres/subgenres, vibe & pacing, and dismissed titles — to generate personalised game recommendations using **Google Gemini 3.5 Flash**.

Built with a React + Vite frontend and Vercel Serverless Functions backed by **Turso (libSQL)** and **Clerk** authentication, it supports both instant guest use (`localStorage`) and authenticated cross-device cloud sync.

---

## Key Features

- **Context-Aware AI Recommendations (`Gemini 3.5 Flash`):**
  - Splits ratings into **Loved (4–5★)**, **Mixed (3★)**, and **Disliked (1–2★)** signals alongside top unrated playtime.
  - Supports collapsible **genre & subgenre** filters, **Vibe & Pacing** tags, **Play Style** preferences, and automatic/manual **Platform** filtering.
  - Tracks **Past Picks** (so regenerating always produces fresh suggestions) and **Not Interested** dismissals (persisted as negative signals).
  - Clicking any recommended game opens a **Storefront Chooser** for Steam, Epic Games, GOG, Xbox Store, PlayStation Store, and Nintendo eShop.
- **Multi-Account Platform Sync (Steam, Xbox & GOG):**
  - Connect multiple accounts per platform; duplicate titles across accounts on the same platform automatically **combine playtime** without double-counting on re-sync, while keeping cross-platform copies separate.
  - Automatic edition deduplication (e.g., merging base + Enhanced/Definitive editions) and filtering of non-game extras (soundtracks, artbooks, digital goodies).
  - Pulls live official platform cover art, direct storefront links, Xbox `MinutesPlayed` stats, and last-played timestamps with a configurable **1–20 year inactive game cleanup** tool.
- **Large-Library Performance:**
  - Incremental pagination (`Load more`), `React.memo` row rendering, instant client-side library search, and platform filter pills for smooth browsing across 500+ games.
  - Vercel Edge caching (`s-maxage` + `stale-while-revalidate`) on Steam Store, RAWG, GOG, and Xbox endpoints.

---

## Architecture & Security

- **Zero Client-Side Secrets:** All third-party API keys (`GEMINI_API_KEY`, `RAWG_API_KEY`, `STEAM_API`, `XBL_API_KEY`, `TURSO_TOKEN`, `CLERK_SECRET_KEY`) are accessed exclusively inside server-side Vercel Functions (`api/`).
- **Authenticated Cloud Sync (`/api/user`):** Database reads and writes in Turso are strictly gated behind cryptographically verified **Clerk JWTs** (`@clerk/backend`), with atomic write transactions (`DELETE` + `INSERT` batching) to prevent duplicates and race conditions.
- **API Hardening (`api/_security.mjs` & `vercel.json`):**
  - Production-locked CORS allowlist (`gamefinder.uk`), per-IP sliding-window rate limiting, strict regex parameter validation, payload size caps, and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4 |
| **Backend** | Vercel Serverless Functions (Node.js ES Modules) |
| **Auth** | Clerk (`@clerk/react`, `@clerk/backend`) |
| **Database** | Turso / libSQL (`@libsql/client`) |
| **AI & APIs** | Google Gemini 3.5 Flash, Steam Web & Store API, OpenXBL (Xbox Live), GOG Public API, RAWG API |
| **Observability & Hosting** | Vercel, Cloudflare DNS, Vercel Web Analytics & Speed Insights |

---

## Project Structure

```text
game-finder/
├── api/
│   ├── _security.mjs   # CORS allowlist, Clerk JWT verification, headers & rate limiting
│   ├── db.mjs          # Lazy Turso client, schema migrations & atomic library sync
│   ├── gemini.mjs      # Server-side Gemini 3.5 Flash JSON recommendation endpoint
│   ├── gog.mjs         # GOG public profile library & playtime proxy
│   ├── rawg.mjs        # RAWG search & metadata fallback proxy with edge caching
│   ├── steam.mjs       # Read-only Steam Web & Store API proxy (batch details + search)
│   ├── user.mjs        # Clerk-authenticated cloud sync endpoint
│   └── xbox.mjs        # OpenXBL profile, title history & MinutesPlayed stats proxy
├── public/
│   ├── logo-full.png   # Wordmark logo
│   ├── logo-icon.png   # App icon / favicon
│   ├── robots.txt      # Search engine crawl rules
│   └── sitemap.xml     # XML sitemap
├── src/
│   ├── App.jsx         # Main React application
│   ├── index.css       # Tailwind CSS entry
│   └── main.jsx        # React root (ClerkProvider, Analytics, SpeedInsights)
├── index.html          # SEO metadata, Open Graph cards & JSON-LD schema
├── vercel.json         # Global HTTP security headers
└── package.json
```

---

## Local Setup

### Prerequisites
- **Node.js** 20+ and **npm**
- **Vercel CLI** (`npm i -g vercel`) to run `/api/*` serverless functions locally

### Run Locally
```bash
git clone https://github.com/HuffAbd/game-finder.git
cd game-finder
npm install
vercel dev
```

### Environment Variables (`.env.local` / Vercel)

| Variable | Required | Scope | Description |
| :--- | :---: | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Server | Google Gemini API key |
| `RAWG_API_KEY` | Yes | Server | RAWG API key for search & metadata fallback |
| `STEAM_API` | Yes | Server | Steam Web API key |
| `TURSO_URL` | Yes | Server | Turso database URL (`libsql://...`) |
| `TURSO_TOKEN` | Yes | Server | Turso database auth token |
| `VITE_CLERK_PUBLISHABLE_KEY` | Optional | Client | Clerk publishable key (`pk_...`) for user accounts |
| `CLERK_SECRET_KEY` | Optional | Server | Clerk secret key (`sk_...`) for JWT verification |
| `XBL_API_KEY` | Optional | Server | OpenXBL API key for Xbox Gamertag sync |
| `ALLOWED_ORIGIN` | Optional | Server | Extra CORS origin(s) if self-hosting |

---

## Author

Built by **Huthaifa Abdullah** ([@HuffAbd](https://github.com/HuffAbd)) · [gamefinder.uk](https://www.gamefinder.uk/)
