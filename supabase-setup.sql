-- Run this once in Supabase: SQL Editor -> New query -> Run.
create table if not exists public.tickets (
  id text primary key,
  title text not null,
  category text not null,
  location text not null,
  description text not null default '',
  priority text not null,
  status text not null default 'Open',
  created_at timestamptz not null,
  updated_at timestamptz not null
);

-- The Vercel backend accesses this table with the server-only service-role key.
-- Do not put that key in index.html, app.js, or any other public file.
alter table public.tickets enable row level security;
