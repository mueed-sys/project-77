-- PROJECT 77 — Supabase Schema
-- Run this in the Supabase SQL editor

-- Weights table
create table if not exists weights (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  value_kg    numeric(5,2) not null,
  logged_at   timestamptz not null default now(),
  note        text,
  created_at  timestamptz not null default now()
);

-- Meals table
create table if not exists meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  name        text not null,
  calories    numeric(7,2) not null,
  protein     numeric(6,2) not null default 0,
  carbs       numeric(6,2) not null default 0,
  fat         numeric(6,2) not null default 0,
  grams       numeric(6,2) not null default 100,
  meal_type   text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  logged_at   timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

-- Workouts table
create table if not exists workouts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete cascade not null,
  type          text not null check (type in ('cardio','weights','sports','walking')),
  name          text not null,
  duration_min  integer,
  calories      numeric(7,2),
  notes         text,
  logged_at     timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

-- RLS on all tables
alter table weights  enable row level security;
alter table meals    enable row level security;
alter table workouts enable row level security;

-- Weights policies
create policy "weights: own rows" on weights
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Meals policies
create policy "meals: own rows" on meals
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Workouts policies
create policy "workouts: own rows" on workouts
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Indexes for common queries
create index if not exists weights_user_logged  on weights  (user_id, logged_at desc);
create index if not exists meals_user_logged    on meals    (user_id, logged_at desc);
create index if not exists workouts_user_logged on workouts (user_id, logged_at desc);
