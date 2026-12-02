-- T091: deleting the auth user (what the delete-account Edge Function does) removes every
-- personal row (FR-036). If a new per-user table is added without ON DELETE CASCADE, this fails.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, instance_id, aud, role, email, is_anonymous) values
  ('d1000000-0000-4000-8000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'del@test.local', false),
  ('d1000000-0000-4000-8000-0000000000d2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'keep@test.local', false);
update public.profiles set daily_minutes = 5, format = 'read', timezone = 'UTC'
  where user_id in ('d1000000-0000-4000-8000-0000000000d1', 'd1000000-0000-4000-8000-0000000000d2');

-- One row in every per-user table for each user.
create temporary table t_piece as
  select id from public.content_pieces where status = 'published' order by slug limit 1;
do $$
declare
  u uuid;
  p uuid := (select id from t_piece);
begin
  foreach u in array array['d1000000-0000-4000-8000-0000000000d1', 'd1000000-0000-4000-8000-0000000000d2']::uuid[] loop
    insert into public.profile_goals (user_id, goal_id) values (u, 1);
    insert into public.daily_sessions (user_id, local_date, piece_id, session_type) values (u, current_date, p, 'cards');
    insert into public.piece_views (user_id, piece_id) values (u, p);
    insert into public.saved_items (user_id, item_type, item_id, piece_id) values (u, 'piece', p, p);
    insert into public.collections (user_id, name) values (u, 'List');
    insert into public.entitlements (user_id, is_premium) values (u, true);
    insert into public.notification_prefs (user_id) values (u) on conflict do nothing;
    insert into public.push_devices (user_id, platform, expo_push_token) values (u, 'ios', 'ExponentPushToken[' || u || ']');
    insert into public.notification_log (user_id, type, local_date) values (u, 'daily', current_date);
    insert into public.streak_excused_days (user_id, local_date) values (u, current_date - 5);
  end loop;
end $$;

create function pg_temp.personal_rows(p_user uuid) returns bigint language plpgsql as $$
declare
  t text;
  n bigint;
  total bigint := 0;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name in ('user_id', 'anon_user_id')
      and tb.table_type = 'BASE TABLE'
  loop
    execute format('select count(*) from public.%I where %I = $1', t,
      (select column_name from information_schema.columns where table_schema = 'public'
         and table_name = t and column_name in ('user_id', 'anon_user_id') limit 1))
      into n using p_user;
    total := total + n;
  end loop;
  return total;
end $$;

select cmp_ok(pg_temp.personal_rows('d1000000-0000-4000-8000-0000000000d1'), '>=', 10::bigint,
  'the user has personal rows before deletion');

delete from auth.users where id = 'd1000000-0000-4000-8000-0000000000d1';

select is(pg_temp.personal_rows('d1000000-0000-4000-8000-0000000000d1'), 0::bigint,
  'deleting the auth user removes every personal row in every per-user table');
select cmp_ok(pg_temp.personal_rows('d1000000-0000-4000-8000-0000000000d2'), '>=', 10::bigint,
  'other users keep their rows');

select * from finish();
rollback;
