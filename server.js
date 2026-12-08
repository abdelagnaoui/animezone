const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const DB_FILE = path.join(__dirname, "data", "catalog.json");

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
  if (!token || token !== ADMIN_PASSWORD) return res.status(401).json({ error: "Invalid admin password." });
  next();
}

// Search and catalog data are fetched server-side from Jikan (MyAnimeList data API).
app.get("/api/anime/top", async (req, res) => {
  try {
    const page = Math.max(1, Math.min(10, Number(req.query.page) || 1));
    const response = await fetch(`https://api.jikan.moe/v4/top/anime?page=${page}&limit=18`);
    if (!response.ok) throw new Error("Anime data provider unavailable");
    res.json(await response.json());
  } catch (e) { res.status(502).json({ error: e.message }); }
});
app.get("/api/anime/airing", async (req, res) => {
  try {
    const response = await fetch("https://api.jikan.moe/v4/seasons/now?limit=18");
    if (!response.ok) throw new Error("Anime data provider unavailable");
    res.json(await response.json());
  } catch (e) { res.status(502).json({ error: e.message }); }
});
app.get("/api/anime/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (!q) return res.json({ data: [] });
    const response = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=18`);
    if (!response.ok) throw new Error("Anime data provider unavailable");
    res.json(await response.json());
  } catch (e) { res.status(502).json({ error: e.message }); }
});
app.get("/api/anime/:id", async (req, res) => {
  try {
    const response = await fetch(`https://api.jikan.moe/v4/anime/${encodeURIComponent(req.params.id)}/full`);
    if (!response.ok) return res.status(response.status).json({ error: "Anime not found." });
    res.json(await response.json());
  } catch (e) { res.status(502).json({ error: e.message }); }
});

// Verify owner password without ever returning it to the browser.
app.post("/api/admin/login", (req, res) => {
  const password = String((req.body || {}).password || "");
  if (!password || password !== ADMIN_PASSWORD) return res.status(401).json({ error: "Incorrect admin password." });
  res.json({ ok: true });
});

// Licensed titles and video URLs are managed by the site owner.
app.get("/api/catalog", (req, res) => res.json(readCatalog()));
app.post("/api/catalog", adminOnly, (req, res) => {
  const { title, animeId, episode, videoUrl, poster } = req.body || {};
  if (!title || !videoUrl || !/^https?:\/\//i.test(videoUrl)) {
    return res.status(400).json({ error: "Title and a valid licensed video URL are required." });
  }
  const items = readCatalog();
  const item = {
    id: Date.now().toString(),
    title: String(title).slice(0, 120),
    animeId: animeId ? String(animeId).slice(0, 30) : "",
    episode: String(episode || "1").slice(0, 20),
    videoUrl: String(videoUrl).slice(0, 2000),
    poster: poster && /^https?:\/\//i.test(poster) ? String(poster).slice(0, 2000) : "",
    addedAt: new Date().toISOString()
  };
  items.unshift(item);
  writeCatalog(items);
  res.status(201).json(item);
});
app.delete("/api/catalog/:id", adminOnly, (req, res) => {
  const items = readCatalog();
  const next = items.filter(x => x.id !== req.params.id);
  if (next.length === items.length) return res.status(404).json({ error: "Entry not found." });
  writeCatalog(next);
  res.json({ ok: true });
});

app.get("/admin", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("/admin/", (req, res) => res.sendFile(path.join(__dirname, "public", "admin.html")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`AnimeZone running at http://localhost:${PORT}`));
