-- Table privileges for the API roles.
--
-- Newer hosted Supabase projects no longer grant anon / authenticated / service_role access to
-- tables created in `public`. Local Supabase still does, so everything worked in development but
-- every direct table call on the cloud project failed with "permission denied" (42501): the
-- onboarding sync could not update `profiles`, so Today answered 409 "Finish onboarding first".
--
-- Grants below mirror the RLS policies in 0005 and later migrations: a role gets a privilege only
-- where a policy can allow it, and RLS still decides which rows. Tables with no policies
-- (streak_excused_days, streak_freeze_log, account_merge_tokens, revenuecat_events) get no
-- client grants; they are reached only through security definer functions and service_role.

-- Server-side jobs and edge functions (bypass RLS, but still need privileges).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Public catalogue: readable before sign-in.
grant select on public.goals, public.content_pieces, public.key_insights, public.idea_cards,
  public.quiz_questions, public.flashcard_points, public.piece_goals, public.piece_topics,
  public.audio_assets
  to anon;

-- Catalogue: editors write it through ALL policies (CMS); everyone signed in reads it.
grant select, insert, update, delete on public.content_pieces, public.key_insights,
  public.idea_cards, public.quiz_questions, public.flashcard_points, public.piece_goals,
  public.piece_topics, public.audio_assets, public.editors
  to authenticated;
grant select on public.goals to authenticated;
grant select, insert on public.content_reviews to authenticated;
grant select, update on public.cms_notifications to authenticated;

-- A user's own data (rows limited by RLS).
grant select, insert, update on public.profiles, public.notification_prefs to authenticated;
grant select, insert, delete on public.profile_goals, public.collection_items to authenticated;
grant select, update, delete on public.collections to authenticated;
grant select, delete on public.saved_items to authenticated;
grant select, insert, update, delete on public.push_devices to authenticated;
grant select on public.daily_sessions, public.entitlements, public.notification_log,
  public.piece_views, public.quiz_answers, public.streaks
  to authenticated;

grant usage, select on all sequences in schema public to authenticated;
