begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email, email_confirmed_at) values
  ('542f0937-bdb3-4047-805b-61116f96d19d', 'favorite-one@wm.edu', now()),
  ('28623c42-e1b6-4ffd-996b-4d39b2280b42', 'favorite-two@wm.edu', now()),
  ('2d317282-c650-418f-9cd3-3b29c8eb2949', 'favorite-unconfirmed@wm.edu', null);
insert into public.recipes (recipe_id, name, source_product_sku, is_mto, minimized, ingredient_item) values
  ('favorite-chicken', 'Diced Chicken', 'favorite-commons-sku', false, false, true),
  ('market-place|favorite-chicken', 'Diced Chicken', 'favorite-market-sku', false, false, true);
insert into public.menu_offerings
  (offering_id, location_key, date, meal_period_id, station_id, station_name, recipe_id, source_product_sku)
values
  ('favorite-piazza-1', 'commons-dining-hall', current_date + 30, 25, 131788, 'Piazza', 'favorite-chicken', 'favorite-commons-sku'),
  ('favorite-balance', 'commons-dining-hall', current_date + 30, 25, 131782, 'True Balance', 'favorite-chicken', 'favorite-commons-sku'),
  ('favorite-piazza-2', 'commons-dining-hall', current_date + 31, 25, 131788, 'Piazza', 'favorite-chicken', 'favorite-commons-sku'),
  ('favorite-deli', 'market-place', current_date + 30, 25, 291633, 'Deli', 'market-place|favorite-chicken', 'favorite-market-sku');
insert into public.servings (sku, recipe_id, serving_size, calories, allergen_information_incomplete) values
  ('favorite-small', 'favorite-chicken', '1 portion', 0, false),
  ('favorite-large', 'favorite-chicken', '2 portions', null, false);
insert into public.offering_servings (offering_id, serving_sku) values
  ('favorite-piazza-1', 'favorite-small'), ('favorite-piazza-2', 'favorite-small'),
  ('favorite-balance', 'favorite-small'), ('favorite-balance', 'favorite-large');

set local role authenticated;
set local request.jwt.claim.sub = '542f0937-bdb3-4047-805b-61116f96d19d';
select lives_ok($$select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', true)$$,
  'An upcoming recipe can be saved before service');
select lives_ok($$select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', true)$$,
  'A repeated save succeeds');
select is((select count(*) from read_recipe_favorites()), 1::bigint,
  'Repeated saves and menu appearances yield one favorite');
select is((select to_jsonb(f) from read_recipe_favorites() f), '{
  "recipe_id":"favorite-chicken","location_key":"commons-dining-hall","name":"Diced Chicken",
  "stations":["Piazza","True Balance"],"servings":[
    {"serving_size":"1 portion","calories":0},{"serving_size":"2 portions","calories":null}
  ]}'::jsonb, 'Card includes unique stations and portions, preserves missing calories, and omits dates');
select is((select count(*) from menu_offerings o where o.recipe_id = 'favorite-chicken' and is_favorite(o)),
  3::bigint, 'All stations and service dates share the same saved state');
select is((select is_favorite(o) from menu_offerings o where o.offering_id = 'favorite-deli'),
  false, 'A dish with the same name in another hall has its own star');
select throws_ok($$select set_recipe_favorite('market-place', 'favorite-chicken', true)$$,
  '42501', null, 'A recipe cannot be saved against the wrong hall');
select set_recipe_favorite('market-place', 'market-place|favorite-chicken', true);
select is((select count(*) from read_recipe_favorites()), 2::bigint,
  'Both halls can be saved independently, including favorites with no serving data');

set local request.jwt.claim.sub = '28623c42-e1b6-4ffd-996b-4d39b2280b42';
select is_empty($$select * from read_recipe_favorites()$$, 'Another account cannot see the saved card');
select is((select is_favorite(o) from menu_offerings o where o.offering_id = 'favorite-balance'),
  false, 'Another account sees its own star state');
select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', false);

set local request.jwt.claim.sub = '542f0937-bdb3-4047-805b-61116f96d19d';
select is((select count(*) from read_recipe_favorites()), 2::bigint,
  'A different account cannot remove the favorite');
select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', false);
select lives_ok($$select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', false)$$,
  'A repeated removal succeeds');
select is((select f.location_key from read_recipe_favorites() f), 'market-place',
  'Removing the favorite clears only the selected hall and recipe');

set local request.jwt.claim.sub = '2d317282-c650-418f-9cd3-3b29c8eb2949';
select throws_ok($$select set_recipe_favorite('commons-dining-hall', 'favorite-chicken', true)$$,
  '42501', null, 'Unconfirmed accounts cannot save favorites');
set local role anon;
select throws_ok($$select * from read_recipe_favorites()$$, '42501', null, 'Anonymous users cannot read favorites');

reset role;
select * from finish();
rollback;
