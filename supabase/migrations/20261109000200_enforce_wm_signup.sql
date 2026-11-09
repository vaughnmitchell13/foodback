begin;

-- Mirror the existing hosted Before User Created hook for local Supabase Auth.
create or replace function public.enforce_wm_signup(event jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  signup_email text := lower(btrim(coalesce(event->'user'->>'email', '')));
begin
  if signup_email !~ '^[^@[:space:]]+@wm[.]edu$' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'A @wm.edu email address is required.'
    ));
  end if;

  return '{}'::jsonb;
end;
$$;

grant usage on schema public to supabase_auth_admin;
revoke execute on function public.enforce_wm_signup(jsonb) from public, anon, authenticated;
grant execute on function public.enforce_wm_signup(jsonb) to supabase_auth_admin;

commit;
