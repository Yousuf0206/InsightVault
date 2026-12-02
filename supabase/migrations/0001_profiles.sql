-- T013: goals, profiles, profile_goals (plan.md Data model).

create table public.goals (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  sort_order smallint not null
);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- IANA zone, e.g. 'Europe/London'. Server derives each session's local date from this (FR-011).
  timezone text not null default 'UTC',
  daily_minutes smallint check (daily_minutes in (5, 10, 15)),
  format text check (format in ('read', 'listen', 'mix')),
  reminder_time time,
  onboarding_completed_at timestamptz,
  first_session_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_goals (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  goal_id smallint not null references public.goals (id),
  primary key (user_id, goal_id)
);

-- Reject unknown time zones so local-date math never fails later.
create function public.validate_profile_timezone() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown time zone: %', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger profiles_validate_timezone
before insert or update of timezone on public.profiles
for each row execute function public.validate_profile_timezone();

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

-- A user selects at most 4 goals (FR-002). The minimum of 1 is enforced by onboarding.
create function public.enforce_max_profile_goals() returns trigger
language plpgsql as $$
begin
  if (select count(*) from public.profile_goals where user_id = new.user_id) >= 4 then
    raise exception 'A user can select at most 4 goals' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profile_goals_max_four
before insert on public.profile_goals
for each row execute function public.enforce_max_profile_goals();

-- Every auth user (anonymous or not) gets a profile row on creation.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
