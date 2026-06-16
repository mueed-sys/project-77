-- PROJECT 77 — Single-user schema (no auth)
-- Run this in the Supabase SQL editor

create table if not exists weights (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null default 'project77-owner',
  value_kg   numeric(5,2) not null,
  logged_at  timestamptz not null default now(),
  note       text,
  created_at timestamptz not null default now()
);

create table if not exists meals (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null default 'project77-owner',
  name       text not null,
  calories   numeric(7,2) not null,
  protein    numeric(6,2) not null default 0,
  carbs      numeric(6,2) not null default 0,
  fat        numeric(6,2) not null default 0,
  grams      numeric(6,2) not null default 100,
  meal_type  text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  logged_at  timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists workouts (
  id            uuid primary key default gen_random_uuid(),
  user_id       text not null default 'project77-owner',
  type          text not null check (type in ('cardio','weights','sports','walking')),
  name          text not null,
  duration_min  integer,
  calories      numeric(7,2),
  notes         text,
  logged_at     timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

-- No RLS needed — single user app
alter table weights  disable row level security;
alter table meals    disable row level security;
alter table workouts disable row level security;

-- Indexes
create index if not exists weights_logged  on weights  (logged_at desc);
create index if not exists meals_logged    on meals    (logged_at desc);
create index if not exists workouts_logged on workouts (logged_at desc);
