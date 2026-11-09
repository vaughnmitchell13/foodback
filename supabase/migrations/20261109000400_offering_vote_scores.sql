begin;

create index offering_votes_offering_idx on public.offering_votes (offering_id);

-- Expose only the total. Students can still read only their own individual votes.
create function public.vote_score(public.menu_offerings)
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select coalesce(sum(v.value), 0)
  from public.offering_votes as v
  where v.offering_id = $1.offering_id
    and (select foodback_private.is_verified_wm_user());
$$;

-- The caller's table permissions and row policies enforce ownership and can_vote.
create function public.set_offering_vote(p_offering_id text, p_value smallint)
returns bigint
language sql volatile security invoker
set search_path = ''
as $$
  insert into public.offering_votes (offering_id, value)
  values (p_offering_id, p_value)
  on conflict (user_id, offering_id) do update set value = excluded.value;

  select public.vote_score(m)
  from public.menu_offerings as m
  where m.offering_id = p_offering_id;
$$;

revoke all on function public.vote_score(public.menu_offerings),
  public.set_offering_vote(text, smallint) from public, anon;
grant execute on function public.vote_score(public.menu_offerings),
  public.set_offering_vote(text, smallint) to authenticated;

notify pgrst, 'reload schema';
commit;
