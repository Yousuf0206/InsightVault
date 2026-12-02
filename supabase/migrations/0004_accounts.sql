-- T016: entitlements, notifications, editors (plan.md Data model; FR-041, FR-047..FR-050).

-- Written only by the revenuecat-webhook edge function (service role). Users can read their own.
create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_premium boolean not null default false,
  plan text check (plan in ('monthly', 'yearly')),
  trial_ends_at timestamptz,
  expires_at timestamptz,
  store text check (store in ('app_store', 'play_store')),
  updated_at timestamptz not null default now()
);

-- One row per user, applies to all devices. No trial toggle: trial-ending reminders are always
-- sent while a trial is active (FR-047).
create table public.notification_prefs (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  daily_enabled boolean not null default true,
  streak_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- One row per device (FR-048). The token is globally unique; on sign-in it moves to the new user.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  expo_push_token text not null unique,
  last_seen_at timestamptz not null default now(),
  disabled_at timestamptz
);

create index push_devices_user_active_idx on public.push_devices (user_id) where disabled_at is null;

-- One row per notification (not per device); enforces the 2/day cap and priority (FR-049, FR-050).
create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  type text not null check (type in ('daily', 'streak_at_risk', 'trial_ending')),
  local_date date not null,
  sent_at timestamptz not null default now(),
  device_ids uuid[] not null default '{}'
);

create index notification_log_user_date_idx on public.notification_log (user_id, local_date);

create table public.editors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('writer', 'reviewer', 'admin')),
  created_at timestamptz not null default now()
);
