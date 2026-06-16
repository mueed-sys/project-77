-- PROJECT 77 — Single-user schema (no auth, no RLS)
-- Run this entire file in Supabase SQL editor

-- ── User profile ──────────────────────────────────────────────────────────────
create table if not exists user_profile (
  id                    text primary key default 'project77-owner',
  height_cm             numeric(5,2) not null default 181,
  age                   integer not null default 22,
  sex                   text not null default 'male' check (sex in ('male','female')),
  current_weight        numeric(5,2) not null default 105,
  goal_weight           numeric(5,2) not null default 77,
  target_date           date not null default '2025-09-05',
  activity_factor       numeric(4,2) not null default 1.4,
  adjusted_maintenance  numeric(7,2),
  last_adjustment_date  date,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Seed default profile (safe to re-run — does nothing if row exists)
insert into user_profile (id) values ('project77-owner')
on conflict (id) do nothing;

-- ── Weights ───────────────────────────────────────────────────────────────────
create table if not exists weights (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null default 'project77-owner',
  value_kg   numeric(5,2) not null,
  logged_at  timestamptz not null default now(),
  note       text,
  created_at timestamptz not null default now()
);

-- ── Meals ─────────────────────────────────────────────────────────────────────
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

-- ── Workouts ──────────────────────────────────────────────────────────────────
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

-- ── Disable RLS (single-user personal app) ───────────────────────────────────
alter table user_profile disable row level security;
alter table weights      disable row level security;
alter table meals        disable row level security;
alter table workouts     disable row level security;

-- ── Indexes ───────────────────────────────────────────────────────────────────
create index if not exists weights_logged  on weights  (logged_at desc);
create index if not exists meals_logged    on meals    (logged_at desc);
create index if not exists workouts_logged on workouts (logged_at desc);
