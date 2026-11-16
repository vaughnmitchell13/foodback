begin;

-- Existing RLS permits verified users to delete only their own votes.
-- Withdrawal does not require can_vote; creating or changing a vote still does.
grant delete on public.offering_votes to authenticated;

-- NULL explicitly clears a vote, so retrying a clear cannot create it again.
create or replace function public.set_offering_vote(p_offering_id text, p_value smallint)
returns bigint
language sql volatile security invoker
set search_path = ''
as $$
  delete from public.offering_votes
  where p_value is null
    and offering_id = p_offering_id
    and user_id = (select auth.uid());

  insert into public.offering_votes (offering_id, value)
  select p_offering_id, p_value
  where p_value is not null
  on conflict (user_id, offering_id) do update set value = excluded.value;

  select public.vote_score(m)
  from public.menu_offerings as m
  where m.offering_id = p_offering_id;
$$;

revoke all on function public.set_offering_vote(text, smallint) from public, anon;
grant execute on function public.set_offering_vote(text, smallint) to authenticated;

notify pgrst, 'reload schema';
commit;
