-- Fozor Campaigns (ফজর ক্যাম্পেইনস) - 5 Waqt Namaz Tracker Schema
-- Run this SQL inside Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  gender text not null default 'male' check (gender in ('male', 'female')),
  role text not null default 'member' check (role in ('member', 'admin')),
  fajr_goal_days integer not null default 40 check (fajr_goal_days >= 1 and fajr_goal_days <= 365),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration if profiles table already existed without role column
alter table public.profiles
  add column if not exists role text not null default 'member'
  check (role in ('member', 'admin'));

-- 2. Daily 5-Waqt Prayer Logs (1 row per user per date)
create table if not exists public.prayer_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,

  -- Status per waqt: 'pending' | 'ontime' | 'late' | 'qaza' | 'excused'
  fajr_status text not null default 'pending' check (fajr_status in ('pending', 'ontime', 'late', 'qaza', 'excused')),
  fajr_sunnah boolean not null default false,
  fajr_jamat boolean not null default false,

  dhuhr_status text not null default 'pending' check (dhuhr_status in ('pending', 'ontime', 'late', 'qaza', 'excused')),
  dhuhr_sunnah boolean not null default false,
  dhuhr_jamat boolean not null default false,

  asr_status text not null default 'pending' check (asr_status in ('pending', 'ontime', 'late', 'qaza', 'excused')),
  asr_sunnah boolean not null default false,
  asr_jamat boolean not null default false,

  maghrib_status text not null default 'pending' check (maghrib_status in ('pending', 'ontime', 'late', 'qaza', 'excused')),
  maghrib_sunnah boolean not null default false,
  maghrib_jamat boolean not null default false,

  isha_status text not null default 'pending' check (isha_status in ('pending', 'ontime', 'late', 'qaza', 'excused')),
  isha_sunnah boolean not null default false,
  isha_jamat boolean not null default false,

  -- Extra / Other Daily Activities (5 pts max: 2 + 2 + 1)
  quran_recitation boolean not null default false,
  hadith_reading boolean not null default false,
  nafl_prayer boolean not null default false,
  nafl_details jsonb not null default '{}'::jsonb,
  witr_done boolean not null default false,

  daily_points integer not null default 0 check (daily_points >= 0 and daily_points <= 45),
  daily_score integer not null default 0 check (daily_score >= 0 and daily_score <= 100),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, log_date)
);

-- Safe migration if prayer_logs table already existed before 45-point scoring & extra amals
alter table public.prayer_logs
  add column if not exists quran_recitation boolean not null default false,
  add column if not exists hadith_reading boolean not null default false,
  add column if not exists nafl_prayer boolean not null default false,
  add column if not exists nafl_details jsonb not null default '{}'::jsonb,
  add column if not exists witr_done boolean not null default false,
  add column if not exists daily_points integer not null default 0 check (daily_points >= 0 and daily_points <= 45);

create index if not exists idx_prayer_logs_user_date
  on public.prayer_logs (user_id, log_date desc);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.prayer_logs enable row level security;

-- Admin check helper (security definer avoids RLS recursion on profiles)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- RLS Policies: Each user can only read & write their own data; Admins can read all
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Admins view all profiles" on public.profiles;
create policy "Admins view all profiles"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "Users manage own prayer logs" on public.prayer_logs;
create policy "Users manage own prayer logs"
  on public.prayer_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admins view all prayer logs" on public.prayer_logs;
create policy "Admins view all prayer logs"
  on public.prayer_logs for select
  using (public.is_admin());

-- Auto-create profile row on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, gender)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    case when (new.raw_user_meta_data ->> 'gender') = 'female' then 'female' else 'male' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
