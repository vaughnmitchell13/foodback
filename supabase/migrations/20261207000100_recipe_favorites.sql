begin;

create table foodback_private.recipe_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  location_key text not null,
  recipe_id text not null references public.recipes(recipe_id) on delete cascade,
  primary key (user_id, location_key, recipe_id)
);

create index menu_offerings_recipe_location_idx on public.menu_offerings (recipe_id, location_key);

alter table foodback_private.recipe_favorites enable row level security;
revoke all on foodback_private.recipe_favorites from public, anon, authenticated;
grant select, insert (location_key, recipe_id), delete on foodback_private.recipe_favorites to authenticated;

create policy own_verified_favorites on foodback_private.recipe_favorites
  for all to authenticated
  using (user_id = (select auth.uid()) and (select foodback_private.is_verified_wm_user()))
  with check (
    user_id = (select auth.uid()) and (select foodback_private.is_verified_wm_user())
    and exists (
      select 1 from public.menu_offerings o
      where o.location_key = recipe_favorites.location_key and o.recipe_id = recipe_favorites.recipe_id
    )
  );

-- Set the desired state explicitly so repeated saves and removals are safe to retry.
create function public.set_recipe_favorite(p_location_key text, p_recipe_id text, p_saved boolean)
returns void language plpgsql volatile security invoker set search_path = ''
as $$
begin
  if p_saved is null then
    raise exception 'A favorite state is required' using errcode = '22023';
  elsif p_saved then
    insert into foodback_private.recipe_favorites (location_key, recipe_id)
    values (p_location_key, p_recipe_id)
    on conflict (user_id, location_key, recipe_id) do nothing;
  else
    delete from foodback_private.recipe_favorites
    where user_id = (select auth.uid()) and location_key = p_location_key and recipe_id = p_recipe_id;
  end if;
end;
$$;

-- PostgREST computed field shared by all of a recipe's offerings in the same hall.
create function public.is_favorite(public.menu_offerings)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from foodback_private.recipe_favorites f
    where f.user_id = (select auth.uid()) and f.location_key = $1.location_key and f.recipe_id = $1.recipe_id
  );
$$;

create function public.read_recipe_favorites()
returns table (recipe_id text, location_key text, name text, stations text[], servings jsonb)
language sql stable security invoker set search_path = ''
as $$
  select f.recipe_id, f.location_key, r.name,
    array(
      select distinct o.station_name from public.menu_offerings o
      where o.recipe_id = f.recipe_id and o.location_key = f.location_key and o.station_name is not null
      order by o.station_name
    ),
    coalesce((
      select jsonb_agg(to_jsonb(portion) order by portion.serving_size, portion.calories)
      from (
        select distinct s.serving_size, s.calories
        from public.menu_offerings o
        join public.offering_servings os on os.offering_id = o.offering_id
        join public.servings s on s.sku = os.serving_sku
        where o.recipe_id = f.recipe_id and o.location_key = f.location_key
      ) portion
    ), '[]'::jsonb)
  from foodback_private.recipe_favorites f
  join public.recipes r on r.recipe_id = f.recipe_id
  where f.user_id = (select auth.uid())
  order by r.name, f.location_key, f.recipe_id;
$$;

revoke all on function public.set_recipe_favorite(text, text, boolean),
  public.is_favorite(public.menu_offerings), public.read_recipe_favorites() from public, anon;
grant execute on function public.set_recipe_favorite(text, text, boolean),
  public.is_favorite(public.menu_offerings), public.read_recipe_favorites() to authenticated;
notify pgrst, 'reload schema';
commit;
