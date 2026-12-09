# AnimeZone — Full-stack anime catalog

Responsive anime discovery site with a Node.js/Express backend, Jikan metadata, local watchlist, and an owner-managed licensed-video catalog.

## Requirements
- Node.js 18 or newer
- Supabase project (PostgreSQL)
- Internet access for Jikan anime metadata

## Configure environment
Set these variables in your hosting provider's environment-variable settings (or in a local, untracked `.env` file):

- `ADMIN_PASSWORD`: strong private admin password
- `SUPABASE_URL`: project URL, e.g. `https://YOUR_PROJECT_REF.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY`: server-side service-role key from Supabase API keys

Never commit `.env` or expose the service-role key in browser JavaScript. Keep Supabase RLS enabled. The backend uses the service-role key only on the server. If Supabase variables are absent, the app falls back to the local JSON catalog for development.

## Run locally
1. Run `npm install`.
2. Create a local `.env` file using `.env.example` as a guide.
3. Set a strong `ADMIN_PASSWORD` and your Supabase server credentials.
4. Run `npm start`.
5. Open http://localhost:3000.

## Database
Run `supabase/schema.sql` once in the Supabase SQL Editor. The backend stores anime, episode, and video-source records in the corresponding tables. The `/api/health` endpoint reports whether Supabase environment variables are configured.

## Included
- Popular and currently airing anime, search, and details via Jikan
- Browser-local watchlist
- Admin form for adding and deleting licensed video sources
- Supabase PostgreSQL catalog with JSON fallback for local development

## Demo media and attribution
The catalog includes Big Buck Bunny as a playback test. It is an animated short by the Blender Foundation, licensed under Creative Commons Attribution 3.0 (CC BY 3.0). Keep the film's full credits and provide this attribution when redistributing it: `© copyright 2008, Blender Foundation / www.bigbuckbunny.org`. License: https://creativecommons.org/licenses/by/3.0/ . The demo entry points to the Blender-hosted video; confirm playback in the deployed player before relying on that source.

## Important
Only add video sources that you own or have explicit distribution rights to. Confirm rights before making any source public. The app does not scrape or bypass unauthorized streaming services.

Before public launch, add secure admin sessions (rather than a browser-stored password), rate limiting, input validation, monitoring, backups, and a suitable licensed video host/CDN. Review Jikan and artwork providers' terms for your use case.
