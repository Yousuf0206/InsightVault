-- T017: row-level security for every public table (plan.md "Row-level security").
--
-- Model:
--   * Anonymous app users sign in with Supabase anonymous auth, so they have the `authenticated`
--     role like signed-in users. `anon` is a client with no session at all.
--   * Users read published content and only their own rows.
--   * Activity writes that carry rules (limits, streak dates, completion) go through RPCs or edge
--     functions (security definer / service role), so those tables get no client write policies.
--   * Editors (writer / reviewer / admin) access CMS tables by role.
--   * entitlements: readable by its owner, writable only by the service role (bypasses RLS).

-- ---------------------------------------------------------------------------
-- Editor helpers (security definer so policies don't recurse through editors' own RLS)
-- ---------------------------------------------------------------------------

create function public.editor_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.editors where user_id = (select auth.uid());
$$;

create function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.editors where user_id = (select auth.uid()));
$$;

create function public.has_editor_role(roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.editors where user_id = (select auth.uid()) and role = any (roles)
  );
$$;

revoke execute on function public.editor_role(), public.is_editor(), public.has_editor_role(text[])
  from public;
grant execute on function public.editor_role(), public.is_editor(), public.has_editor_role(text[])
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'goals', 'profiles', 'profile_goals',
    'content_pieces', 'content_reviews', 'key_insights', 'idea_cards', 'quiz_questions',
    'flashcard_points', 'piece_goals', 'piece_topics', 'audio_assets',
    'daily_sessions', 'piece_views', 'quiz_answers', 'saved_items', 'collections',
    'collection_items', 'streaks',
    'entitlements', 'notification_prefs', 'push_devices', 'notification_log', 'editors'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create policy goals_read on public.goals for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------

create policy profiles_own_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy profiles_own_insert on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy profile_goals_own_select on public.profile_goals for select to authenticated
  using (user_id = (select auth.uid()));
create policy profile_goals_own_insert on public.profile_goals for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profile_goals_own_delete on public.profile_goals for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Content: published rows are public; editors see and edit everything; only admins delete.
-- ---------------------------------------------------------------------------

create policy content_pieces_read on public.content_pieces for select to anon, authenticated
  using (status = 'published' or (select public.is_editor()));
create policy content_pieces_editor_insert on public.content_pieces for insert to authenticated
  with check ((select public.is_editor()));
create policy content_pieces_editor_update on public.content_pieces for update to authenticated
  using ((select public.is_editor())) with check ((select public.is_editor()));
create policy content_pieces_admin_delete on public.content_pieces for delete to authenticated
  using ((select public.has_editor_role(array['admin'])));

do $$
declare
  t text;
begin
  foreach t in array array['key_insights', 'idea_cards', 'quiz_questions', 'flashcard_points',
                           'piece_goals', 'piece_topics', 'audio_assets']
  loop
    execute format($f$
      create policy %1$I on public.%2$I for select to anon, authenticated
        using (
          exists (select 1 from public.content_pieces p
                  where p.id = piece_id and p.status = 'published')
          or (select public.is_editor())
        )$f$, t || '_read', t);
    execute format($f$
      create policy %1$I on public.%2$I for all to authenticated
        using ((select public.is_editor())) with check ((select public.is_editor()))$f$,
      t || '_editor_write', t);
  end loop;
end;
$$;

-- Reviews: editors read; only reviewers/admins create, and only as themselves.
create policy content_reviews_editor_read on public.content_reviews for select to authenticated
  using ((select public.is_editor()));
create policy content_reviews_reviewer_insert on public.content_reviews for insert to authenticated
  with check (
    (select public.has_editor_role(array['reviewer', 'admin']))
    and reviewer_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------------
-- User activity: own rows. Writes with rules go through RPCs / edge functions.
-- ---------------------------------------------------------------------------

create policy daily_sessions_own_read on public.daily_sessions for select to authenticated
  using (user_id = (select auth.uid()));
create policy piece_views_own_read on public.piece_views for select to authenticated
  using (user_id = (select auth.uid()));
create policy quiz_answers_own_read on public.quiz_answers for select to authenticated
  using (user_id = (select auth.uid()));
create policy streaks_own_read on public.streaks for select to authenticated
  using (user_id = (select auth.uid()));

-- Saving is limited (FR-021) so inserts go through toggle_save; unsaving is always allowed.
create policy saved_items_own_read on public.saved_items for select to authenticated
  using (user_id = (select auth.uid()));
create policy saved_items_own_delete on public.saved_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- Creating is limited (FR-021) so inserts go through create_collection; rename/delete are free.
create policy collections_own_read on public.collections for select to authenticated
  using (user_id = (select auth.uid()));
create policy collections_own_update on public.collections for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy collections_own_delete on public.collections for delete to authenticated
  using (user_id = (select auth.uid()));

-- Adding a saved item to a collection is not limited, but both sides must be the user's own.
create policy collection_items_own_read on public.collection_items for select to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())));
create policy collection_items_own_insert on public.collection_items for insert to authenticated
  with check (
    exists (select 1 from public.collections c
            where c.id = collection_id and c.user_id = (select auth.uid()))
    and exists (select 1 from public.saved_items s
                where s.id = saved_item_id and s.user_id = (select auth.uid()))
  );
create policy collection_items_own_delete on public.collection_items for delete to authenticated
  using (exists (select 1 from public.collections c
                 where c.id = collection_id and c.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Accounts and notifications
-- ---------------------------------------------------------------------------

create policy entitlements_own_read on public.entitlements for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update/delete policies: only the service role (RevenueCat webhook) writes.

create policy notification_prefs_own_select on public.notification_prefs for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_prefs_own_insert on public.notification_prefs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy notification_prefs_own_update on public.notification_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Own devices only. Moving a token to another user on sign-in is done server-side (T106).
create policy push_devices_own_select on public.push_devices for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_devices_own_insert on public.push_devices for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy push_devices_own_update on public.push_devices for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_devices_own_delete on public.push_devices for delete to authenticated
  using (user_id = (select auth.uid()));

create policy notification_log_own_read on public.notification_log for select to authenticated
  using (user_id = (select auth.uid()));

-- Editors: see your own role; admins manage the list.
create policy editors_read on public.editors for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_editor_role(array['admin'])));
create policy editors_admin_write on public.editors for all to authenticated
  using ((select public.has_editor_role(array['admin'])))
  with check ((select public.has_editor_role(array['admin'])));
