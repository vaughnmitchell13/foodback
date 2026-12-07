begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(7);

insert into auth.users (id, email, email_confirmed_at)
values ('1889b12d-6fa2-4291-b981-484af8307e46', 'comment-test@wm.edu', now());
insert into public.recipes (recipe_id, name, source_product_sku, is_mto, minimized, ingredient_item)
values ('comment-test-recipe', 'Test dish', 'comment-test-sku', false, false, false);
insert into public.menu_offerings
  (offering_id, location_key, date, meal_period_id, station_id, station_name, recipe_id, source_product_sku)
values ('comment-test-offering', 'market-place', '2026-12-03', 25, 291624, 'Grill', 'comment-test-recipe', 'comment-test-sku');

set local role authenticated;
set local request.jwt.claim.sub = '1889b12d-6fa2-4291-b981-484af8307e46';
select throws_ok(
  $$select submit_offering_comment('comment-test-offering', 'Test review', null, 'b8067f91-0a64-4639-b73d-e5c015ddaa25')$$,
  '22023', null, 'Students must acknowledge the identity notice');
select throws_ok($$select * from foodback_private.offering_comments$$,
  '42501', null, 'Students cannot read the private table');
select lives_ok(
  $$select submit_offering_comment('comment-test-offering', 'Test review', 2, 'b8067f91-0a64-4639-b73d-e5c015ddaa25')$$,
  'A verified student can submit an acknowledged comment');
select is_empty($$select * from read_offering_comments('comment-test-offering')$$,
  'Pending comments are hidden even from their author');

reset role;
select is((select u.email from foodback_private.offering_comments c join auth.users u on u.id = c.author_id
           where c.offering_id = 'comment-test-offering' and c.identity_notice_version = 2),
  'comment-test@wm.edu', 'Administrators can identify the author and verify acknowledgment');
update foodback_private.offering_comments set review_status = 'published' where offering_id = 'comment-test-offering';

set local role authenticated;
select is((select to_jsonb(c) - 'comment_id' - 'posted_at' from read_offering_comments('comment-test-offering') c),
  '{"body":"Test review"}'::jsonb, 'Published comments expose the body with no author or moderation fields');
set local role anon;
select throws_ok($$select * from read_offering_comments('comment-test-offering')$$,
  '42501', null, 'Signed-out users cannot read published comments');

reset role;
select * from finish();
rollback;
