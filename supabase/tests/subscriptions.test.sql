-- T097: RevenueCat events → entitlements (0016). Purchase, trial, renewal, cancel, refund,
-- expiration, billing issue, duplicates, out-of-order, unknown users, transfer.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, instance_id, aud, role, email, is_anonymous) values
  ('e1000000-0000-4000-8000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'buyer@test.local', false),
  ('e1000000-0000-4000-8000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'other@test.local', false);

create function pg_temp.ev(p_id text, p_type text, p_user text, p_extra jsonb default '{}',
                           p_at interval default '0') returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'type', p_type, 'app_user_id', p_user,
           'event_timestamp_ms', (extract(epoch from now() + p_at) * 1000)::bigint) || p_extra;
$$;
create function pg_temp.ms(p interval) returns bigint language sql as $$
  select (extract(epoch from now() + p) * 1000)::bigint $$;
create function pg_temp.ent() returns public.entitlements language sql as $$
  select * from public.entitlements where user_id = 'e1000000-0000-4000-8000-0000000000e1' $$;

-- Yearly trial starts.
select is(public.apply_revenuecat_event(pg_temp.ev('ev1', 'INITIAL_PURCHASE', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('product_id', 'iv_premium_yearly', 'period_type', 'TRIAL', 'store', 'APP_STORE',
                     'expiration_at_ms', pg_temp.ms('7 days')), '-10 minutes'))->>'outcome',
  'premium', 'trial purchase grants Premium');
select ok((pg_temp.ent()).is_premium, 'is_premium after trial start');
select is((pg_temp.ent()).plan, 'yearly', 'plan from product id');
select is((pg_temp.ent()).store, 'app_store', 'store mapped');
select ok((pg_temp.ent()).trial_ends_at between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour',
  'trial_ends_at = trial expiration (first charge)');
select ok(public.has_premium('e1000000-0000-4000-8000-0000000000e1'), 'has_premium agrees');

-- Duplicate delivery is a no-op.
select is(public.apply_revenuecat_event(pg_temp.ev('ev1', 'EXPIRATION', 'e1000000-0000-4000-8000-0000000000e1'))->>'outcome',
  'duplicate', 'same event id is applied once');
select ok((pg_temp.ent()).is_premium, 'duplicate did not change the entitlement');

-- Trial converts: renewal at normal period clears trial_ends_at.
select is(public.apply_revenuecat_event(pg_temp.ev('ev2', 'RENEWAL', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('product_id', 'iv_premium_yearly', 'period_type', 'NORMAL', 'store', 'APP_STORE',
                     'expiration_at_ms', pg_temp.ms('365 days')), '-5 minutes'))->>'outcome',
  'premium', 'renewal keeps Premium');
select ok((pg_temp.ent()).trial_ends_at is null, 'no trial after conversion');

-- An older event arriving late is ignored.
select is(public.apply_revenuecat_event(pg_temp.ev('ev-old', 'EXPIRATION', 'e1000000-0000-4000-8000-0000000000e1',
  '{}', '-1 hour'))->>'outcome', 'stale', 'out-of-order older event is ignored');
select ok((pg_temp.ent()).is_premium, 'stale expiration did not remove Premium');

-- Cancel (auto-renew off): access continues to the end of the period.
select is(public.apply_revenuecat_event(pg_temp.ev('ev3', 'CANCELLATION', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('cancel_reason', 'UNSUBSCRIBE', 'expiration_at_ms', pg_temp.ms('365 days')), '-4 minutes'))->>'outcome',
  'cancelled', 'cancellation recorded');
select ok((pg_temp.ent()).is_premium and not (pg_temp.ent()).auto_renew, 'still Premium, auto-renew off');

-- Billing issue: access follows expiration (grace period).
select is(public.apply_revenuecat_event(pg_temp.ev('ev4', 'BILLING_ISSUE', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('expiration_at_ms', pg_temp.ms('3 days')), '-3 minutes'))->>'outcome',
  'billing_issue', 'billing issue recorded');
select ok((pg_temp.ent()).billing_issue_at is not null and (pg_temp.ent()).is_premium, 'grace period keeps access');

-- Refund: access ends now; saves stay (no other table touched).
insert into public.saved_items (user_id, item_type, item_id, piece_id)
select 'e1000000-0000-4000-8000-0000000000e1', 'piece', id, id
from public.content_pieces where status = 'published' order by slug limit 1;
select is(public.apply_revenuecat_event(pg_temp.ev('ev5', 'CANCELLATION', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('cancel_reason', 'CUSTOMER_SUPPORT'), '-2 minutes'))->>'outcome',
  'refunded', 'refund recorded');
select ok(not public.has_premium('e1000000-0000-4000-8000-0000000000e1'), 'refund removes Premium');
select is((select count(*)::int from public.saved_items where user_id = 'e1000000-0000-4000-8000-0000000000e1'),
  1, 'saved items remain after Premium ends');

-- Expiration on a fresh purchase.
select public.apply_revenuecat_event(pg_temp.ev('ev6', 'INITIAL_PURCHASE', 'e1000000-0000-4000-8000-0000000000e1',
  jsonb_build_object('product_id', 'iv_premium_monthly', 'period_type', 'NORMAL', 'store', 'PLAY_STORE',
                     'expiration_at_ms', pg_temp.ms('30 days')), '-1 minute'));
select is((pg_temp.ent()).plan, 'monthly', 'monthly plan, no trial');
select public.apply_revenuecat_event(pg_temp.ev('ev7', 'EXPIRATION', 'e1000000-0000-4000-8000-0000000000e1'));
select ok(not (pg_temp.ent()).is_premium, 'expiration removes Premium');

-- Alias resolution and unknown users.
select is(public.apply_revenuecat_event(jsonb_build_object('id', 'ev8', 'type', 'INITIAL_PURCHASE',
  'app_user_id', '$RCAnonymousID:abc', 'aliases', jsonb_build_array('$RCAnonymousID:abc', 'e1000000-0000-4000-8000-0000000000e2'),
  'product_id', 'iv_premium_yearly', 'expiration_at_ms', pg_temp.ms('30 days'),
  'event_timestamp_ms', pg_temp.ms('0')))->>'user_id',
  'e1000000-0000-4000-8000-0000000000e2', 'user resolved from aliases');
select is(public.apply_revenuecat_event(pg_temp.ev('ev9', 'INITIAL_PURCHASE', '$RCAnonymousID:zzz'))->>'outcome',
  'unknown_user', 'unknown user is recorded, not applied');

-- Transfer from e2 to e1.
select public.apply_revenuecat_event(jsonb_build_object('id', 'ev10', 'type', 'TRANSFER',
  'transferred_from', jsonb_build_array('e1000000-0000-4000-8000-0000000000e2'),
  'transferred_to', jsonb_build_array('e1000000-0000-4000-8000-0000000000e1'),
  'event_timestamp_ms', pg_temp.ms('1 minute')));
select ok(public.has_premium('e1000000-0000-4000-8000-0000000000e1')
          and not public.has_premium('e1000000-0000-4000-8000-0000000000e2'),
  'transfer moves Premium to the new user');

select * from finish();
rollback;
