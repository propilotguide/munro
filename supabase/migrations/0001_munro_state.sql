-- Munro v0.1: single-user state, written only by the Next.js server
-- with the service role key. RLS is on with no policies, so the public
-- (anon / publishable) key cannot read or write this table.

create table if not exists public.munro_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.munro_state enable row level security;
