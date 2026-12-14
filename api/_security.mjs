// api/_security.mjs — Shared CORS, security headers, and rate limiting for Vercel Functions

const rateBuckets = new Map();

function getAllowedOrigins() {
  const origins = new Set([
    "https://game-finder-weld.vercel.app",
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
  ]);
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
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
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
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
