const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const DB_FILE = path.join(__dirname, "data", "catalog.json");
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const useSupabase = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
// Cached, serialized Jikan requests prevent bursts from triggering provider rate limits.
const jikanCache = new Map();
let jikanQueue = Promise.resolve();
let lastJikanRequestAt = 0;
// Small bundled metadata set keeps discovery and search usable when outbound APIs are unreachable.
const fallbackAnime = [
  { mal_id: 1, title: "Cowboy Bebop", title_english: "Cowboy Bebop", type: "TV", year: 1998, score: 8.75, synopsis: "A crew of bounty hunters travels through space in search of their next job.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/4/19644.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/4/19644l.jpg" } }, genres: [{ name: "Action" }, { name: "Sci-Fi" }] },
  { mal_id: 20, title: "Naruto", title_english: "Naruto", type: "TV", year: 2002, score: 8.0, synopsis: "A young ninja works toward recognition and dreams of becoming the leader of his village.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/1141/142503.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/1141/142503l.jpg" } }, genres: [{ name: "Action" }, { name: "Adventure" }] },
  { mal_id: 21, title: "One Piece", title_english: "One Piece", type: "TV", year: 1999, score: 8.7, synopsis: "A young pirate sets out with his crew on a journey to find the legendary treasure.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/1244/138851.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/1244/138851l.jpg" } }, genres: [{ name: "Action" }, { name: "Adventure" }] },
  { mal_id: 1535, title: "Death Note", title_english: "Death Note", type: "TV", year: 2006, score: 8.6, synopsis: "A student discovers a mysterious notebook that gives its owner power over life and death.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/1079/138100.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/1079/138100l.jpg" } }, genres: [{ name: "Mystery" }, { name: "Thriller" }] },
  { mal_id: 5114, title: "Fullmetal Alchemist: Brotherhood", title_english: "Fullmetal Alchemist: Brotherhood", type: "TV", year: 2009, score: 9.1, synopsis: "Two brothers search for a way to restore what they lost after a forbidden alchemical act.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/1208/94745.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/1208/94745l.jpg" } }, genres: [{ name: "Action" }, { name: "Fantasy" }] },
  { mal_id: 9253, title: "Steins;Gate", title_english: "Steins;Gate", type: "TV", year: 2011, score: 9.0, synopsis: "A group of friends discovers unexpected consequences while experimenting with messages to the past.", images: { jpg: {} }, genres: [{ name: "Sci-Fi" }, { name: "Thriller" }] },
  { mal_id: 11061, title: "Hunter x Hunter", title_english: "Hunter x Hunter", type: "TV", year: 2011, score: 9.0, synopsis: "A young boy begins a journey to become a Hunter and find his absent father.", images: { jpg: { image_url: "https://cdn.myanimelist.net/images/anime/1337/99013.jpg", large_image_url: "https://cdn.myanimelist.net/images/anime/1337/99013l.jpg" } }, genres: [{ name: "Action" }, { name: "Adventure" }] },
  { mal_id: 918, title: "Gintama", title_english: "Gintama", type: "TV", year: 2006, score: 8.9, synopsis: "In an unusual version of Edo, an eccentric freelancer takes on jobs with his companions.", images: { jpg: {} }, genres: [{ name: "Comedy" }, { name: "Action" }] }
];
function findFallbackAnime(id) { return fallbackAnime.find(item => String(item.mal_id) === String(id)); }
function logJikanError(label, error) {
  const cause = error && error.cause;
  console.error(label, error?.message || error, cause ? { causeCode: cause.code, causeMessage: cause.message, causeName: cause.name } : "No nested cause");
}
async function fetchJikan(apiPath, ttlMs) {
  const cached = jikanCache.get(apiPath);
  if (cached && Date.now() - cached.savedAt < ttlMs) return cached.data;
  const request = jikanQueue.then(async () => {
    const latest = jikanCache.get(apiPath);
    if (latest && Date.now() - latest.savedAt < ttlMs) return latest.data;
    const delay = Math.max(0, 1150 - (Date.now() - lastJikanRequestAt));
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      lastJikanRequestAt = Date.now();
      let response = await fetch("https://api.jikan.moe/v4" + apiPath, { headers: { Accept: "application/json", "User-Agent": "AnimeZone/1.0" }, signal: controller.signal });
      if (response.status === 429) {
        await new Promise(resolve => setTimeout(resolve, 1400));
        lastJikanRequestAt = Date.now();
        response = await fetch("https://api.jikan.moe/v4" + apiPath, { headers: { Accept: "application/json", "User-Agent": "AnimeZone/1.0" } });
      }
      if (!response.ok) throw new Error("Jikan HTTP " + response.status);
      const data = await response.json();
      jikanCache.set(apiPath, { data, savedAt: Date.now() });
      return data;
    } finally { clearTimeout(timeout); }
  });
  jikanQueue = request.catch(() => {});
  try { return await request; } catch (error) { if (cached) return cached.data; throw error; }
}


app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function readCatalog() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return []; }
}
function writeCatalog(items) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2));
}
function adminOnly(req, res, next) {
  const token = req.headers["x-admin-password"];
  if (!ADMIN_PASSWORD || !token || token !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Invalid admin password." });
  }
  next();
}

async function supabaseRequest(table, options = {}) {
  const { method = "GET", query = "", body, prefer } = options;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query ? `?${query}` : ""}`, {
    method,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const message = data && data.message ? data.message : "Supabase database request failed.";
    throw new Error(message);
  }
  return data;
}

// Jikan proxy with server-side caching and request throttling.
app.get("/api/anime/top", async (req, res) => {
  try { const page = Math.max(1, Math.min(10, Number(req.query.page) || 1)); res.set("Cache-Control", "public, max-age=300"); res.json(await fetchJikan("/top/anime?page=" + page + "&limit=18", 600000)); }
  catch (e) { logJikanError("Jikan top anime:", e); res.set("X-Anime-Data-Source", "local-fallback").json({ data: fallbackAnime, pagination: { has_next_page: false } }); }
});
app.get("/api/anime/airing", async (req, res) => {
  try { res.set("Cache-Control", "public, max-age=300"); res.json(await fetchJikan("/seasons/now?limit=18", 600000)); }
  catch (e) { logJikanError("Jikan airing anime:", e); res.set("X-Anime-Data-Source", "local-fallback").json({ data: [], pagination: { has_next_page: false } }); }
});
app.get("/api/anime/search", async (req, res) => {
  try { const q = String(req.query.q || "").trim().slice(0, 100); if (!q) return res.json({ data: [] }); res.set("Cache-Control", "public, max-age=60"); res.json(await fetchJikan("/anime?q=" + encodeURIComponent(q) + "&limit=18", 60000)); }
  catch (e) { logJikanError("Jikan search:", e); const q = String(req.query.q || "").trim().toLowerCase(); const data = fallbackAnime.filter(item => (item.title + " " + item.title_english).toLowerCase().includes(q)); res.set("X-Anime-Data-Source", "local-fallback").json({ data }); }
});
app.get("/api/anime/:id", async (req, res) => {
  try { const id = String(req.params.id || ""); if (!/^\d{1,10}$/.test(id)) return res.status(400).json({ error: "Invalid anime ID." }); res.json(await fetchJikan("/anime/" + id + "/full", 1800000)); }
  catch (e) { logJikanError("Jikan details:", e); const item = findFallbackAnime(req.params.id); if (item) return res.set("X-Anime-Data-Source", "local-fallback").json({ data: item }); res.status(404).json({ error: "Anime details are unavailable in the offline catalog." }); }
});
app.post("/api/admin/login", (req, res) => {
  const password = String((req.body || {}).password || "");
  if (!ADMIN_PASSWORD || !password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Incorrect admin password." });
  }
  res.json({ ok: true });
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true, database: useSupabase ? "supabase-configured" : "json-fallback" });
});

app.get("/api/catalog", async (req, res) => {
  if (!useSupabase) return res.json(readCatalog());
  try {
    const rows = await supabaseRequest("video_sources", {
      query: "select=id,source_url,quality,language,episode:episodes(id,episode_number,anime:anime(title,poster_url))&order=created_at.desc"
    });
    const items = (rows || []).map(row => ({
      id: row.id,
      title: row.episode?.anime?.title || "Untitled anime",
      episode: row.episode?.episode_number ?? "1",
      videoUrl: row.source_url,
      poster: row.episode?.anime?.poster_url || "",
      quality: row.quality || "",
      language: row.language || ""
    }));
    res.json(items);
  } catch (e) { res.status(502).json({ error: e.message }); }
});

app.post("/api/catalog", adminOnly, async (req, res) => {
  const { title, animeId, episode, videoUrl, poster } = req.body || {};
  if (!title || !videoUrl || !/^https?:\/\//i.test(videoUrl)) {
    return res.status(400).json({ error: "Title and a valid licensed video URL are required." });
  }
  const item = {
    id: Date.now().toString(),
    title: String(title).slice(0, 120),
    animeId: animeId ? String(animeId).slice(0, 30) : "",
    episode: String(episode || "1").slice(0, 20),
    videoUrl: String(videoUrl).slice(0, 2000),
    poster: poster && /^https?:\/\//i.test(poster) ? String(poster).slice(0, 2000) : "",
    addedAt: new Date().toISOString()
  };

  if (!useSupabase) {
    const items = readCatalog();
    items.unshift(item);
    writeCatalog(items);
    return res.status(201).json(item);
  }

  try {
    const externalSource = item.animeId ? "jikan" : "animezone";
    const externalId = item.animeId || `manual-${Date.now()}`;
    const animeRows = await supabaseRequest("anime", {
      method: "POST",
      query: "on_conflict=external_source,external_id",
      prefer: "resolution=merge-duplicates,return=representation",
      body: {
        external_source: externalSource,
        external_id: externalId,
        title: item.title,
        poster_url: item.poster || null
      }
    });
    const anime = animeRows && animeRows[0];
    if (!anime) throw new Error("Could not create or find the anime record.");

    const episodeRows = await supabaseRequest("episodes", {
      method: "POST",
      query: "on_conflict=anime_id,season_number,episode_number",
      prefer: "resolution=merge-duplicates,return=representation",
      body: {
        anime_id: anime.id,
        season_number: 1,
        episode_number: Number(item.episode) || 1
      }
    });
    const episodeRow = episodeRows && episodeRows[0];
    if (!episodeRow) throw new Error("Could not create or find the episode record.");

    const sourceRows = await supabaseRequest("video_sources", {
      method: "POST",
      prefer: "return=representation",
      body: {
        episode_id: episodeRow.id,
        provider: "AnimeZone admin",
        source_type: "other",
        source_url: item.videoUrl,
        rights_confirmed: false
      }
    });
    const source = sourceRows && sourceRows[0];
    res.status(201).json({ ...item, id: source?.id || item.id });
  } catch (e) { res.status(502).json({ error: e.message }); }
});

app.delete("/api/catalog/:id", adminOnly, async (req, res) => {
  if (!useSupabase) {
    const items = readCatalog();
    const next = items.filter(x => x.id !== req.params.id);
    if (next.length === items.length) return res.status(404).json({ error: "Entry not found." });
    writeCatalog(next);
    return res.json({ ok: true });
  }
  try {
    await supabaseRequest("video_sources", {
      method: "DELETE",
      query: `id=eq.${encodeURIComponent(req.params.id)}`
    });
    res.json({ ok: true });
  } catch (e) { res.status(502).json({ error: e.message }); }
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("/admin/", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`AnimeZone running at http://localhost:${PORT}`));
