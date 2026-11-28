-- Munro plan: one row per training week. The app reads it through the
-- Next.js server (service role). Claude writes new weeks here directly.

create table if not exists public.munro_plan (
  id text primary key,            -- "b1w1"
  starts_on date not null,
  ends_on date not null,
  week jsonb not null,            -- the full Week object (see lib/types.ts)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.munro_plan enable row level security;
grant select, insert, update on table public.munro_plan to service_role;
