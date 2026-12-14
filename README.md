<p align="center">
  <img src="public/logo-full.png" alt="Game Finder" height="64" />
</p>

<p align="center">
  <strong>AI-powered video game recommendations tailored to your Steam library, playtime, ratings, and taste.</strong>
</p>

<p align="center">
  <a href="https://game-finder-weld.vercel.app/">Live Demo</a> ·
  <a href="#features">Features</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="#deployment">Deployment</a>
</p>

---

## Features

- **AI-Powered Recommendations (Gemini 3.5 Flash):** Analyses your rated games, high-playtime titles, genres, and play styles to suggest 10 personalised games with tailored explanations, tags, and confidence indicators.
- **Steam Library Import & Sync:** Connect any public Steam profile via vanity URL or 17-digit SteamID64 to import owned games and playtime, with automatic edition deduplication (e.g., merging base + Enhanced/Definitive editions) and live Steam Store cover art.
- **Manual Search & Tracking:** Search RAWG's database of 500k+ titles, add games manually, rate them 1–5 stars, edit hours played, and filter/sort your library.
- **Cloud & Local Persistence:** Saves your library and preferences to **Turso (libSQL)** when connected to Steam, with instant `localStorage` fallback.
- **Secure Serverless Architecture:** All third-party API keys (`Gemini`, `RAWG`, `Steam`, `Turso`) live strictly server-side inside Vercel Serverless Functions with origin-restricted CORS, input validation, and per-IP rate limiting — zero keys are exposed in the client bundle.

---

## Tech Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS 4
- **Backend:** Vercel Serverless Functions (`api/gemini.mjs`, `api/rawg.mjs`, `api/steam.mjs`, `api/db.mjs`, `api/_security.mjs`)
- **AI:** Google Gemini API (`gemini-3.5-flash`)
- **Game Data:** Steam Web API, Steam Store API, RAWG API
- **Database:** Turso (`@libsql/client`)

---

## Project Structure

```text
game-finder/
├── api/
│   ├── _security.mjs   # Shared CORS allowlist, security headers & rate limiting
│   ├── db.mjs          # Turso (libSQL) persistence & edition deduplication
│   ├── gemini.mjs      # Server-side Gemini 3.5 Flash proxy
│   ├── rawg.mjs        # Server-side RAWG proxy with edge caching
│   └── steam.mjs       # Steam Web/Store API proxy & state sync endpoints
├── public/
│   ├── logo-full.png   # Wordmark lockup
│   └── logo-icon.png   # Favicon / app icon
├── src/
│   ├── App.jsx         # Main React application
│   ├── index.css       # Tailwind CSS entry
│   └── main.jsx        # React root
├── index.html
├── vercel.json         # HTTP security headers
└── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and **npm**
- **Vercel CLI** (`npm i -g vercel`) — required locally to run the `/api/*` serverless functions alongside Vite
- API keys for [Google AI Studio (Gemini)](https://aistudio.google.com/), [RAWG](https://rawg.io/apidocs), [Steam Web API](https://steamcommunity.com/dev/apikey), and a [Turso](https://turso.tech/) database

### 1. Clone & Install

```bash
git clone https://github.com/HuffAbd/game-finder.git
cd game-finder
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the project root (gitignored by default):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Google Gemini API key (server-side only) |
| `RAWG_API_KEY` | Yes | RAWG API key for game search & metadata fallback |
| `STEAM_API` | Yes | Steam Web API key for profile & owned games |
| `XBL_API_KEY` | Optional | [OpenXBL](https://xbl.io/) API key (free tier) for Xbox Gamertag library sync |
| `TURSO_URL` | Yes | Turso database URL (`libsql://...`) |
| `TURSO_TOKEN` | Yes | Turso database auth token |
| `VITE_CLERK_PUBLISHABLE_KEY` | Optional | Clerk publishable key (`pk_...`) for user accounts & cloud sync |
| `CLERK_SECRET_KEY` | Optional | Clerk secret key (`sk_...`, server-side only) for JWT verification |
| `ALLOWED_ORIGIN` | Optional | Comma-separated extra CORS origins if self-hosting on a custom domain |

> **Security Note:** Never prefix any of these variables with `VITE_`. All secrets are read exclusively inside `api/` serverless functions.

### 3. Run Locally

```bash
vercel dev
```

This runs both the Vite frontend and the `/api/*` serverless functions locally (usually at `http://localhost:3000`).

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run Vite frontend only (without `/api/*` functions) |
| `npm run build` | Production build to `dist/` |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview production build |

---

## Deployment

This project is designed for zero-config deployment on **Vercel**:

1. Fork or import this repository in the [Vercel Dashboard](https://vercel.com/).
2. Add the environment variables from the table above under **Settings → Environment Variables** (set them as **Secret**).
3. Deploy — Vercel automatically builds the Vite frontend and deploys `api/*.mjs` as Serverless Functions.

---

## Contributing

Contributions, bug reports, and feature suggestions are welcome! Feel free to open an issue or submit a pull request.

---

## Author

Built by **Huthaifa Abdullah** ([@HuffAbd](https://github.com/HuffAbd)).
