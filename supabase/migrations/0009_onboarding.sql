-- T046: update_timezone (plan.md Contracts). The app calls it whenever the device's time zone
-- changes; the server derives every session's local date from profiles.timezone (FR-011).
-- Unknown zones are rejected by the profiles_validate_timezone trigger (0001).

create function public.update_timezone(p_timezone text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  update public.profiles set timezone = p_timezone where user_id = (select auth.uid());
  if not found then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.update_timezone(text) from public, anon;
grant execute on function public.update_timezone(text) to authenticated;
