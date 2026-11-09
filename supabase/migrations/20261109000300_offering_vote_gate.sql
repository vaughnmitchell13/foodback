begin;

-- PostgREST computed field on a scheduled offering. Untimed meals stay locked.
create function public.can_vote(public.menu_offerings)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(
    $1.location_key = 'commons-dining-hall'
    and (statement_timestamp() at time zone 'America/New_York') >=
      $1.date + case $1.meal_period_id
        when 10 then time '07:00' -- breakfast
        when 25 then time '10:00' -- lunch
        when 16 then time '15:30' -- dinner
      end,
    false
  );
$$;

revoke all on function public.can_vote(public.menu_offerings) from public, anon;
grant execute on function public.can_vote(public.menu_offerings) to authenticated, service_role;

create table public.offering_votes (
  offering_id text not null references public.menu_offerings(offering_id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  primary key (user_id, offering_id)
);

alter table public.offering_votes enable row level security;
revoke all on public.offering_votes from public, anon, authenticated;
grant select, insert (offering_id, value), update (value) on public.offering_votes to authenticated;

create policy own_verified_votes on public.offering_votes
  for all to authenticated
  using (user_id = (select auth.uid()) and (select foodback_private.is_verified_wm_user()))
  with check (
    user_id = (select auth.uid()) and (select foodback_private.is_verified_wm_user())
    and exists (
      select 1 from public.menu_offerings as offering
      where offering.offering_id = offering_votes.offering_id
        and public.can_vote(offering)
    )
  );

notify pgrst, 'reload schema';
commit;
