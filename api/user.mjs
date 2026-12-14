// api/user.mjs — Authenticated Clerk user cloud sync endpoint

import { applySecurity, verifyClerkUser } from "./_security.mjs";
import {
  getFullState,
  saveLibrary,
  savePreferences,
  saveAccountProfile,
  getAccountProfile,
} from "./db.mjs";

const MAX_LIBRARY_ITEMS = 2000;
const STEAM_ID_RE = /^\d{17}$/;

export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "GET, POST, OPTIONS", rateLimit: 60, windowMs: 60_000 })) {
    return;
  }

  const auth = await verifyClerkUser(req);
  if (!auth) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const { userId } = auth;

  try {
    if (req.method === "GET") {
      const [state, account] = await Promise.all([
        getFullState(userId),
        getAccountProfile(userId),
      ]);

      // Seamless one-time migration: if new Clerk account has no saved library yet
      // and client passes their existing Steam ID, pull their legacy Steam state.
      const legacySteamId = req.query.legacySteamId;
      if (state.library.length === 0 && legacySteamId && STEAM_ID_RE.test(String(legacySteamId))) {
        const legacy = await getFullState(String(legacySteamId));
        if (legacy.library.length > 0) {
          return res.status(200).json({
            library: legacy.library,
            preferences: legacy.preferences,
            steamProfile: account.steamProfile ?? null,
            gogProfile: account.linkedProfiles?.gog ?? null,
            xboxProfile: account.linkedProfiles?.xbox ?? null,
            migratedFromSteam: true,
          });
        }
      }

      return res.status(200).json({
        library: state.library,
        preferences: state.preferences,
        steamProfile: account.steamProfile ?? null,
        gogProfile: account.linkedProfiles?.gog ?? null,
        xboxProfile: account.linkedProfiles?.xbox ?? null,
      });
    }

    if (req.method === "POST") {
      const { library, preferences, steamProfile, gogProfile, xboxProfile } = req.body ?? {};
      if (Array.isArray(library) && library.length > MAX_LIBRARY_ITEMS) {
        return res.status(413).json({ error: "Library exceeds maximum allowed size" });
      }
      if (Array.isArray(library)) await saveLibrary(userId, library);
      if (preferences && typeof preferences === "object") await savePreferences(userId, preferences);
      if (steamProfile !== undefined || gogProfile !== undefined || xboxProfile !== undefined) {
        await saveAccountProfile(userId, steamProfile ?? null, {
          gog: gogProfile ?? null,
          xbox: xboxProfile ?? null,
        });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("User sync error:", err);
    return res.status(500).json({ error: "Failed to sync user state." });
  }
}
