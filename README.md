# AnimeZone — Full-stack starter

A responsive anime discovery website with a small Node.js backend, search, details, local watchlist, and an owner-managed catalog for videos you are authorized to distribute.

## Requirements
- Node.js 18 or newer
- Internet connection for anime metadata from Jikan API

## Run locally
1. Extract the ZIP.
2. Open a terminal in this folder.
3. Run `npm install`
4. Copy `.env.example` to `.env` (or set the environment variables manually).
5. Change `ADMIN_PASSWORD` to a strong private password.
6. Run `npm start`
7. Open http://localhost:3000

The server currently reads `ADMIN_PASSWORD` from the environment. If you do not use a `.env` loader, set it in your shell before starting:
- Windows PowerShell: `$env:ADMIN_PASSWORD="your-strong-password"; npm start`
- macOS/Linux: `ADMIN_PASSWORD="your-strong-password" npm start`

## Included
- Responsive homepage inspired by modern anime catalog layouts
- Popular and currently airing anime sections
- Anime search and detail modal (Jikan API)
- Watchlist saved in the visitor's browser
- Admin form for adding licensed video URLs
- JSON-file persistence in `data/catalog.json`

## Important before public launch
- Only upload, embed, or stream video content you own or have explicit distribution rights for. This starter does not scrape HiAnime or provide pirated streams.
- Change the default admin password and put the site behind HTTPS.
- For production, replace JSON storage with PostgreSQL/MySQL, add proper admin login/session security, validation, rate limiting, backups, and a CDN/video host.
- Jikan is an unofficial API and has rate limits/availability constraints. Review its terms and MyAnimeList's applicable terms before commercial use.
- Use licensed artwork or confirm permissions for images used commercially.
