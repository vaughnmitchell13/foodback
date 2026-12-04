begin;

create or replace function public.can_vote(public.menu_offerings)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(
    (statement_timestamp() at time zone 'America/New_York') >= $1.date +
      case $1.location_key
        when 'commons-dining-hall' then
          case $1.meal_period_id
            when 10 then time '07:00'
            when 25 then time '10:00'
            when 16 then time '15:30'
          end
        when 'market-place' then
          case
            when $1.meal_period_id in (10, 25) and extract(isodow from $1.date) in (6, 7)
              then time '10:00'
            when $1.meal_period_id = 10 then time '07:00'
            when $1.meal_period_id = 25 then time '10:30'
            when $1.meal_period_id = 16 then time '16:00'
          end
      end,
    false
  );
$$;

notify pgrst, 'reload schema';
commit;
