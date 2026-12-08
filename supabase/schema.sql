-- AnimeZone initial PostgreSQL schema
-- Run this in the Supabase SQL Editor for a new project.
-- Keep RLS enabled. The application backend should use a server-side
-- Supabase service-role key stored only in SnapDeploy environment variables.

create table if not exists public.anime (
  id uuid primary key default gen_random_uuid(),
  external_source text,
  external_id text,
  title text not null,
  original_title text,
  synopsis text,
  poster_url text,
  banner_url text,
  release_year integer,
  genres text[] not null default '{}',
  status text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (external_source, external_id)
);

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.anime(id) on delete cascade,
  season_number integer not null default 1,
  episode_number numeric(8,2) not null,
  title text,
  synopsis text,
  thumbnail_url text,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  unique (anime_id, season_number, episode_number)
);

create table if not exists public.video_sources (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.episodes(id) on delete cascade,
  provider text,
  source_type text not null check (source_type in ('embed', 'hls', 'mp4', 'other')),
  source_url text not null,
  quality text,
  language text,
  is_default boolean not null default false,
  rights_confirmed boolean not null default false,
  rights_reference text,
  created_at timestamptz not null default now()
);

create index if not exists episodes_anime_order_idx
  on public.episodes (anime_id, season_number, episode_number);

create index if not exists video_sources_episode_idx
  on public.video_sources (episode_id);

create index if not exists anime_title_search_idx
  on public.anime using gin (to_tsvector('simple', title));

-- No public/anon write policies are created. Access is performed by the
-- trusted backend only; never put the service-role key in browser JavaScript.
alter table public.anime enable row level security;
alter table public.episodes enable row level security;
alter table public.video_sources enable row level security;
