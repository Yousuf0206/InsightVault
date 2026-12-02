-- Privacy controls (data minimisation, docs/legal/privacy-policy.md sections 6 and 7):
-- 1. Users can turn off usage analytics; server-side PostHog events respect it too.
-- 2. Anonymous accounts that have been inactive for 24 months are deleted automatically.

-- ------------------------------------------------------------------------------ analytics opt-out

alter table public.profiles add column analytics_opt_out boolean not null default false;

create function public.set_analytics_enabled(p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if p_enabled is null then raise exception 'p_enabled is required' using errcode = '22023'; end if;
  update public.profiles set analytics_opt_out = not p_enabled where user_id = uid;
  return p_enabled;
end;
$$;

revoke execute on function public.set_analytics_enabled(boolean) from public, anon;
grant execute on function public.set_analytics_enabled(boolean) to authenticated;

-- For Edge Functions (service role): which of these users turned analytics off.
create function public.analytics_opted_out(p_user_ids uuid[]) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}')
  from public.profiles
  where user_id = any (p_user_ids) and analytics_opt_out;
$$;

revoke execute on function public.analytics_opted_out(uuid[]) from public, anon, authenticated;
grant execute on function public.analytics_opted_out(uuid[]) to service_role;

-- After an anonymous user signs in (merge_users), the app re-sends its stored preference for the
-- new user id, so the choice follows the person, not the old guest id.

-- ------------------------------------------------------------------------------ retention

-- Deletes anonymous (never signed-in) users with no activity for p_months. Users with any
-- purchase record are kept: their subscription history must stay with RevenueCat and the stores.
-- Deleting the auth user cascades to every personal row (tests/delete_account.test.sql).
create function public.purge_inactive_anonymous_users(p_months integer default 24, p_limit integer default 1000)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  if p_months is null or p_months < 12 then
    raise exception 'p_months must be at least 12' using errcode = '22023';
  end if;

  with stale as (
    select u.id
    from auth.users u
    left join public.profiles p on p.user_id = u.id
    where u.is_anonymous
      and not exists (select 1 from public.entitlements e where e.user_id = u.id)
      and not exists (select 1 from public.editors ed where ed.user_id = u.id)
      and greatest(
            u.created_at,
            coalesce(u.last_sign_in_at, u.created_at),
            coalesce(p.updated_at, u.created_at),
            coalesce((select max(ds.created_at) from public.daily_sessions ds where ds.user_id = u.id), u.created_at),
            coalesce((select max(pv.first_seen_at) from public.piece_views pv where pv.user_id = u.id), u.created_at),
            coalesce((select max(pd.last_seen_at) from public.push_devices pd where pd.user_id = u.id), u.created_at)
          ) < now() - make_interval(months => p_months)
    limit p_limit
  )
  delete from auth.users u using stale where u.id = stale.id;

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.purge_inactive_anonymous_users(integer, integer) from public, anon, authenticated;

select cron.schedule(
  'purge-inactive-anonymous-users',
  '30 3 * * *',
  'select public.purge_inactive_anonymous_users(24)'
);
