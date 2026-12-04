begin;

create index if not exists menu_offerings_location_date_period_idx
  on public.menu_offerings (location_key, date, meal_period_id);

-- At most one row per published meal on the selected service date.
-- Prefer the latest date through today. A new hall may have only upcoming menus.
create function public.published_menu_periods(
  hall text, selected_date date, campus_date date, period_ids integer[]
)
returns table (service_date date, period_id integer)
language sql stable security invoker
set search_path = ''
as $$
  with chosen as (
    select coalesce(
      selected_date,
      (select max(o.date) from public.menu_offerings o
       where o.location_key = hall and o.meal_period_id = any(period_ids) and o.date <= campus_date),
      (select min(o.date) from public.menu_offerings o
       where o.location_key = hall and o.meal_period_id = any(period_ids) and o.date > campus_date)
    ) as service_date
  )
  select distinct o.date, o.meal_period_id::integer
  from public.menu_offerings o join chosen on o.date = chosen.service_date
  where o.location_key = hall and o.meal_period_id = any(period_ids);
$$;

revoke all on function public.published_menu_periods(text, date, date, integer[]) from public, anon;
grant execute on function public.published_menu_periods(text, date, date, integer[]) to authenticated;
notify pgrst, 'reload schema';

commit;
