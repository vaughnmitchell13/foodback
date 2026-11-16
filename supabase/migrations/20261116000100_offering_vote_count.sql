begin;

-- Expose the total number of votes without revealing other students' votes.
create function public.vote_count(public.menu_offerings)
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select count(*)
  from public.offering_votes as v
  where v.offering_id = $1.offering_id
    and (select foodback_private.is_verified_wm_user());
$$;

revoke all on function public.vote_count(public.menu_offerings) from public, anon;
grant execute on function public.vote_count(public.menu_offerings) to authenticated;

notify pgrst, 'reload schema';
commit;
