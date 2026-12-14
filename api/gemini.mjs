// api/gemini.mjs — Vercel Serverless Function

import { applySecurity } from "./_security.mjs";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";
const MAX_PROMPT_CHARS = 25_000;

export default async function handler(req, res) {
  if (!applySecurity(req, res, { methods: "POST, OPTIONS", rateLimit: 10, windowMs: 60_000 })) {
    return;
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured" });
  }

  const { prompt } = req.body ?? {};
  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({ error: "Missing prompt" });
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return res.status(413).json({ error: "Prompt exceeds maximum allowed length" });
  }

  try {
    const r = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      return res.status(r.status).json({
        error: err?.error?.message || `Gemini ${r.status}`,
      });
    }

    const data = await r.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return res.status(200).json({ text });
  } catch (err) {
    console.error("Gemini proxy error:", err);
    return res.status(500).json({ error: "Failed to generate recommendations." });
  }
}
