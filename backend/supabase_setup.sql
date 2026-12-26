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

-- Stores VIP digital proposals permanently so share links work on every phone/browser
-- and never fall back to Parvathy's sample proposal.
create table if not exists public.vip_proposals (
  id text primary key,
  client_name text not null default '',
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.vip_proposals enable row level security;

drop policy if exists "Allow vip proposals access" on public.vip_proposals;
create policy "Allow vip proposals access"
  on public.vip_proposals
  for all
  using (true)
  with check (true);
