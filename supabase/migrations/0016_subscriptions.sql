-- T097: entitlements from RevenueCat webhooks (FR-041, US9 scenarios 4–5).
-- The revenuecat-webhook Edge Function checks the shared secret and passes each event to
-- apply_revenuecat_event (service role only). The logic lives here so it is testable in pgTAP
-- (supabase/tests/subscriptions.test.sql).
--
-- Rules
--   * Idempotent: an event id is applied once (revenuecat_events).
--   * Ordered: an event older than the last one applied to that user is recorded but ignored.
--   * INITIAL_PURCHASE, RENEWAL, PRODUCT_CHANGE, UNCANCELLATION → Premium until expiration_at;
--     a TRIAL period sets trial_ends_at (used for the trial reminders, T098).
--   * CANCELLATION → auto_renew off; access continues until expires_at. A refund
--     (cancel_reason CUSTOMER_SUPPORT) ends access now.
--   * EXPIRATION → Premium off. Saves and progress are untouched (US9 scenario 5).
--   * BILLING_ISSUE → billing_issue_at set; access follows expiration_at (store grace period).
--   * TRANSFER → the entitlement moves from transferred_from to transferred_to users.

alter table public.entitlements
  add column auto_renew boolean not null default true,
  add column product_id text,
  add column billing_issue_at timestamptz,
  add column last_event_at timestamptz;

create table public.revenuecat_events (
  id text primary key,
  type text not null,
  user_id uuid,
  event_at timestamptz,
  received_at timestamptz not null default now(),
  outcome text not null,
  payload jsonb not null
);
alter table public.revenuecat_events enable row level security; -- no policies: service only

-- First candidate id that is one of our users (the app logs in to RevenueCat with the Supabase id).
create function public.rc_resolve_user(p_ids text[]) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from unnest(p_ids) with ordinality as c(id, ord)
  join auth.users u on c.id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                   and u.id = c.id::uuid
  order by c.ord limit 1;
$$;

create function public.rc_plan(p_product text) returns text
language sql immutable as $$
  select case
    when p_product ilike '%year%' or p_product ilike '%annual%' then 'yearly'
    when p_product ilike '%month%' then 'monthly'
  end;
$$;

create function public.rc_store(p_store text) returns text
language sql immutable as $$
  select case upper(coalesce(p_store, ''))
    when 'APP_STORE' then 'app_store' when 'MAC_APP_STORE' then 'app_store'
    when 'PLAY_STORE' then 'play_store' end;
$$;

create function public.apply_revenuecat_event(p_event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  ev_id text := p_event->>'id';
  ev_type text := upper(coalesce(p_event->>'type', ''));
  ev_at timestamptz := to_timestamp(coalesce((p_event->>'event_timestamp_ms')::bigint,
                                             (extract(epoch from now()) * 1000)::bigint) / 1000.0);
  expires timestamptz := to_timestamp((p_event->>'expiration_at_ms')::bigint / 1000.0);
  uid uuid;
  last_at timestamptz;
  outcome text;
  ids text[];
  from_ids text[];
  to_uid uuid;
begin
  if ev_id is null then raise exception 'event id missing' using errcode = '22023'; end if;
  if exists (select 1 from public.revenuecat_events where id = ev_id) then
    return jsonb_build_object('outcome', 'duplicate');
  end if;

  ids := array_remove(array[p_event->>'app_user_id', p_event->>'original_app_user_id'], null)
         || coalesce(array(select jsonb_array_elements_text(p_event->'aliases')), '{}');
  if ev_type = 'TRANSFER' then
    ids := coalesce(array(select jsonb_array_elements_text(p_event->'transferred_to')), '{}');
  end if;
  uid := public.rc_resolve_user(ids);

  if uid is null then
    outcome := 'unknown_user';
  else
    select e.last_event_at into last_at from public.entitlements e where e.user_id = uid;
    if last_at is not null and ev_at < last_at and ev_type <> 'TRANSFER' then
      outcome := 'stale';
    elsif ev_type in ('INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION',
                      'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT') then
      insert into public.entitlements as e (user_id, is_premium, plan, trial_ends_at, expires_at, store,
                                            auto_renew, product_id, billing_issue_at, last_event_at, updated_at)
      values (uid, expires is null or expires > now(),
              public.rc_plan(p_event->>'product_id'),
              case when upper(p_event->>'period_type') = 'TRIAL' then expires end,
              expires, public.rc_store(p_event->>'store'),
              ev_type <> 'NON_RENEWING_PURCHASE', p_event->>'product_id', null, ev_at, now())
      on conflict (user_id) do update set
        is_premium = excluded.is_premium, plan = coalesce(excluded.plan, e.plan),
        trial_ends_at = excluded.trial_ends_at, expires_at = excluded.expires_at,
        store = coalesce(excluded.store, e.store), auto_renew = excluded.auto_renew,
        product_id = excluded.product_id, billing_issue_at = null,
        last_event_at = excluded.last_event_at, updated_at = now();
      outcome := 'premium';
    elsif ev_type = 'CANCELLATION' then
      if upper(coalesce(p_event->>'cancel_reason', '')) = 'CUSTOMER_SUPPORT' then
        update public.entitlements set is_premium = false, auto_renew = false, expires_at = now(),
          trial_ends_at = null, last_event_at = ev_at, updated_at = now() where user_id = uid;
        outcome := 'refunded';
      else
        update public.entitlements set auto_renew = false,
          expires_at = coalesce(expires, expires_at), last_event_at = ev_at, updated_at = now()
        where user_id = uid;
        outcome := 'cancelled';
      end if;
    elsif ev_type = 'EXPIRATION' then
      update public.entitlements set is_premium = false, auto_renew = false, trial_ends_at = null,
        expires_at = coalesce(expires, now()), last_event_at = ev_at, updated_at = now()
      where user_id = uid;
      outcome := 'expired';
    elsif ev_type = 'BILLING_ISSUE' then
      update public.entitlements set billing_issue_at = ev_at,
        is_premium = coalesce(expires, expires_at) is null or coalesce(expires, expires_at) > now(),
        expires_at = coalesce(expires, expires_at), last_event_at = ev_at, updated_at = now()
      where user_id = uid;
      outcome := 'billing_issue';
    elsif ev_type = 'TRANSFER' then
      from_ids := coalesce(array(select jsonb_array_elements_text(p_event->'transferred_from')), '{}');
      to_uid := uid;
      insert into public.entitlements as e (user_id, is_premium, plan, trial_ends_at, expires_at, store,
                                            auto_renew, product_id, last_event_at, updated_at)
      select to_uid, f.is_premium, f.plan, f.trial_ends_at, f.expires_at, f.store, f.auto_renew,
             f.product_id, ev_at, now()
      from public.entitlements f
      where f.user_id = public.rc_resolve_user(from_ids)
      on conflict (user_id) do update set
        is_premium = excluded.is_premium, plan = excluded.plan, trial_ends_at = excluded.trial_ends_at,
        expires_at = excluded.expires_at, store = excluded.store, auto_renew = excluded.auto_renew,
        product_id = excluded.product_id, last_event_at = excluded.last_event_at, updated_at = now();
      update public.entitlements set is_premium = false, auto_renew = false, trial_ends_at = null,
        last_event_at = ev_at, updated_at = now()
      where user_id = public.rc_resolve_user(from_ids) and user_id <> to_uid;
      outcome := 'transferred';
    else
      outcome := 'ignored'; -- TEST, SUBSCRIPTION_PAUSED, INVOICE_ISSUANCE, …
    end if;
  end if;

  insert into public.revenuecat_events (id, type, user_id, event_at, outcome, payload)
  values (ev_id, ev_type, uid, ev_at, outcome, p_event);
  return jsonb_build_object('outcome', outcome, 'user_id', uid);
end;
$$;

revoke execute on function public.apply_revenuecat_event(jsonb), public.rc_resolve_user(text[])
  from public, anon, authenticated;
