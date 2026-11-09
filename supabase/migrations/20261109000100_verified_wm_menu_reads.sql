begin;

-- The hosted schema already has one permissive authenticated SELECT policy
-- per table. Restrictive policies are ANDed with every permissive policy.
create schema if not exists foodback_private;
revoke all on schema foodback_private from public, anon, authenticated;
grant usage on schema foodback_private to authenticated;

-- Owned by the migration administrator. Never expose auth.users to API roles.
-- Read the current account so a previously issued JWT cannot preserve a
-- user's eligibility after an email change or deletion.
create function foodback_private.is_verified_wm_user()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users as u
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and not coalesce(u.is_anonymous, false)
      and lower(u.email) ~ '^[^@[:space:]]+@wm[.]edu$'
  );
$$;
revoke all on function foodback_private.is_verified_wm_user() from public, anon;
grant execute on function foodback_private.is_verified_wm_user() to authenticated;

alter table public.recipes enable row level security;
alter table public.servings enable row level security;
alter table public.menu_offerings enable row level security;
alter table public.offering_servings enable row level security;

create policy verified_wm_menu_read on public.recipes
  as restrictive for select to authenticated using ((select foodback_private.is_verified_wm_user()));
create policy verified_wm_menu_read on public.servings
  as restrictive for select to authenticated using ((select foodback_private.is_verified_wm_user()));
create policy verified_wm_menu_read on public.menu_offerings
  as restrictive for select to authenticated using ((select foodback_private.is_verified_wm_user()));
create policy verified_wm_menu_read on public.offering_servings
  as restrictive for select to authenticated using ((select foodback_private.is_verified_wm_user()));

revoke all privileges on table public.recipes, public.servings,
  public.menu_offerings, public.offering_servings from public, anon, authenticated;
grant select on table public.recipes, public.servings,
  public.menu_offerings, public.offering_servings to authenticated;
grant select, insert, update on table public.recipes, public.servings,
  public.menu_offerings, public.offering_servings to service_role;

commit;
