// api/_security.mjs — Shared CORS, security headers, auth verification, and rate limiting

import { verifyToken } from "@clerk/backend";

const rateBuckets = new Map();

export async function verifyClerkUser(req) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return null;
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  try {
    const payload = await verifyToken(token, { secretKey });
    return payload?.sub ? { userId: payload.sub } : null;
  } catch {
    return null;
  }
}

function getAllowedOrigins() {
  const isProd = process.env.VERCEL_ENV === "production";
  const origins = new Set([
    "https://gamefinder.uk",
    "https://www.gamefinder.uk",
  ]);
  if (!isProd) {
    origins.add("http://localhost:5173");
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:5173");
    origins.add("http://127.0.0.1:3000");
    if (process.env.VERCEL_URL) {
      origins.add(`https://${process.env.VERCEL_URL}`);
    }
  }
  if (process.env.ALLOWED_ORIGIN) {
    for (const o of process.env.ALLOWED_ORIGIN.split(",")) {
      const trimmed = o.trim();
      if (trimmed) origins.add(trimmed);
    }
  }
  return origins;
}

export function applySecurity(req, res, { methods = "GET, OPTIONS", rateLimit = 60, windowMs = 60_000 } = {}) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Vary", "Origin");

  const origin = req.headers.origin;
  if (origin) {
    const allowed = getAllowedOrigins();
    if (!allowed.has(origin)) {
      res.status(403).json({ error: "Origin not allowed" });
      return false;
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", methods);
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return false;
  }

  // Lightweight per-IP sliding-window rate limiter
  const ip = String(req.headers["x-forwarded-for"] ?? req.socket?.remoteAddress ?? "unknown")
    .split(",")[0]
    .trim();
  const key = `${req.url?.split("?")[0] ?? "api"}:${ip}`;
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= rateLimit) {
    res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
    res.status(429).json({ error: "Too many requests. Please try again shortly." });
    return false;
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // Prevent unbounded memory growth across long-lived lambda instances
  if (rateBuckets.size > 1000) {
    for (const [k, list] of rateBuckets) {
      if (list.every((t) => now - t >= windowMs)) rateBuckets.delete(k);
    }
  }

  return true;
}
