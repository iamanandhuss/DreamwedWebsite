-- Run this once in your Supabase project: SQL Editor -> New Query -> Run
-- Stores client gallery heart selections & viewer logs persistently so Render restarts/redeploys never wipe them.

create table if not exists public.gallery_selections (
  gallery_id text primary key,
  selected_photo_ids jsonb not null default '[]'::jsonb,
  selections_detail jsonb not null default '[]'::jsonb,
  viewers jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.gallery_selections enable row level security;

-- Note: For best security, set SUPABASE_SERVICE_ROLE_KEY on Render (bypasses RLS)
-- and keep this table private. If using SUPABASE_KEY (anon key) on the server only,
-- the policy below allows REST API read/write from your backend.
drop policy if exists "Allow gallery selections access" on public.gallery_selections;
create policy "Allow gallery selections access"
  on public.gallery_selections
  for all
  using (true)
  with check (true);
