begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into auth.users (id,email,email_confirmed_at) values
  ('236e7853-caf0-448c-8156-dba09ffe958b','screen-one@wm.edu',now()),
  ('2ef6c30e-0832-4f1a-b104-09c36b16ea62','screen-two@wm.edu',now()),
  ('99622dfe-1801-4e8c-af2b-02282455aaae','screen-unconfirmed@wm.edu',null);
insert into recipes(recipe_id,name,source_product_sku,is_mto,minimized,ingredient_item)
values ('screen-chips','Pita chips','screen-sku',false,false,false);
insert into menu_offerings(offering_id,location_key,date,meal_period_id,station_id,station_name,recipe_id,source_product_sku)
select 'screen-'||n, case n when 5 then 'market-place' else 'commons-dining-hall' end,
  date '2040-01-06' + case n when 6 then 1 else 0 end, case n when 7 then 16 else 25 end,
  n, 'Station '||n, 'screen-chips','screen-sku' from generate_series(1,7) n;

-- Isolate queue fixtures when testing an already populated local stack; rolled back below.
update foodback_private.offering_comments set next_screen_at='infinity' where review_status='pending';
update foodback_private.comment_screening_state set resume_at='-infinity';
insert into foodback_private.offering_comments (offering_id,author_id,submission_id,body,identity_notice_version)
values ('screen-1','236e7853-caf0-448c-8156-dba09ffe958b',gen_random_uuid(),'Legacy private comment',1);
create temp table first_claim (comment_id text, body text, lease_token uuid);
create temp table second_claim (like first_claim);
grant select,insert on first_claim,second_claim to service_role;

set local role service_role;
select is_empty($$select * from claim_comment_screening()$$,'Legacy pending comments are never sent out');
set local role authenticated;
set local request.jwt.claim.sub='236e7853-caf0-448c-8156-dba09ffe958b';
select throws_ok($$select * from claim_comment_screening()$$,'42501',null,'Students cannot claim the queue');
select throws_ok($$select finish_comment_screening('1',gen_random_uuid(),'publish')$$,'42501',null,
  'Students cannot publish their own comments');
select throws_ok($$select submit_offering_comment('screen-1','Old consent',1,gen_random_uuid())$$,
  '22023',null,'New submissions require automated screening consent');
select is((select reason from read_my_comment_status('screen-1')),'legacy','The owner can identify an unscreened legacy submission');
select submit_offering_comment('screen-1','Pita chips were extremely dry; I ate at 10pm.',2,'e35b4cc6-2f73-4e6a-a3c0-e09977a5dc0c');
select submit_offering_comment('screen-1','Pita chips were extremely dry; I ate at 10pm.',2,'e35b4cc6-2f73-4e6a-a3c0-e09977a5dc0c');
select is((select to_jsonb(s) from read_my_comment_status('screen-1') s),
  '{"status":"pending","reason":null,"body":null}'::jsonb,'An idempotent submission stays pending');
select submit_offering_comment('screen-1','PITA CHIPS were extremely dry;  I ate at 10pm.',2,gen_random_uuid());
select is((select to_jsonb(s) from read_my_comment_status('screen-1') s),
  '{"status":"rejected","reason":"spam","body":"PITA CHIPS were extremely dry;  I ate at 10pm."}'::jsonb,
  'A new duplicate is rejected locally with an author-visible reason');
set local request.jwt.claim.sub='2ef6c30e-0832-4f1a-b104-09c36b16ea62';
select is_empty($$select * from read_my_comment_status('screen-1')$$,'A peer cannot read another submission status or rejected body');

set local role service_role;
insert into first_claim select * from claim_comment_screening();
select is((select count(*) from first_claim),1::bigint,'One eligible comment is claimed');
select is_empty($$select * from claim_comment_screening()$$,'An active lease prevents double work');
select finish_comment_screening(comment_id,lease_token,'retry') from first_claim;
reset role;
update foodback_private.offering_comments set next_screen_at=statement_timestamp() - interval '1 second'
where id=(select comment_id::bigint from first_claim);
select ok(not foodback_private.comment_screening_due(),'The whole queue pauses on a transient failure');
update foodback_private.comment_screening_state set resume_at='-infinity';
select ok(foodback_private.comment_screening_due(),'Due work resumes when the cooldown expires');
set local role service_role;
insert into second_claim select * from claim_comment_screening();
select isnt((select lease_token from first_claim),(select lease_token from second_claim),'Retries get a new lease token');
select finish_comment_screening(comment_id,lease_token,'content') from first_claim;
reset role;
select is((select c.review_status from foodback_private.offering_comments c join second_claim s on c.id=s.comment_id::bigint),
  'pending','A stale worker cannot reject a newer claim');
set local role service_role;
select finish_comment_screening(comment_id,lease_token,'publish') from second_claim;
select finish_comment_screening(comment_id,lease_token,'content') from second_claim;
reset role;
select is((select c.note_evidence from foodback_private.offering_comments c join second_claim s on c.id=s.comment_id::bigint),
  'were extremely dry','Publishing stores an exact excerpt of the local observation');
set local role authenticated;
select is((select to_jsonb(n)-'comment_id' from read_student_notes('commons-dining-hall','2040-01-06',25) n),
  '{"offering_id":"screen-1","dish_name":"Pita chips","station_name":"Station 1","body":"Pita chips were extremely dry; I ate at 10pm."}'::jsonb,
  'A zero-vote offering can show the original anonymous quote and preserve its qualifier');

reset role;
insert into foodback_private.offering_comments
  (offering_id,author_id,submission_id,body,identity_notice_version,review_status,created_at)
select 'screen-'||n, '236e7853-caf0-448c-8156-dba09ffe958b'::uuid, gen_random_uuid(),
  'The crust stayed crisp at station '||n||'.',1,'published',now()+interval '1 minute'
from generate_series(1,7) n order by n;
insert into foodback_private.offering_comments
  (offering_id,author_id,submission_id,body,identity_notice_version,review_status,created_at)
values ('screen-4','236e7853-caf0-448c-8156-dba09ffe958b',gen_random_uuid(),'I loved it',2,'published',now()+interval '2 minutes'),
  ('screen-4','236e7853-caf0-448c-8156-dba09ffe958b',gen_random_uuid(),'The crust was soggy.',2,'rejected',now()+interval '2 minutes');
set local role authenticated;
select is((select array_agg(offering_id) from read_student_notes('commons-dining-hall','2040-01-06',25)),
  array['screen-4','screen-3','screen-2'],'Only the three newest distinct offerings in the selected meal appear, using ID to break ties');
select is((select body from read_student_notes('commons-dining-hall','2040-01-06',25) where offering_id='screen-4'),
  'The crust stayed crisp at station 4.','A newer generic or rejected comment cannot displace a qualifying quote');

-- A fifth new submission is accepted. Retrying that ID does not count as a sixth.
select submit_offering_comment('screen-2','Comment '||n,2,gen_random_uuid()) from generate_series(1,4) n;
select submit_offering_comment('screen-2','Last comment',2,'1cbaf4df-88cf-4866-8227-fe23502859a4');
select lives_ok($$select submit_offering_comment('screen-2','Last comment',2,'1cbaf4df-88cf-4866-8227-fe23502859a4')$$,
  'A retry is accepted even at the burst limit');
select throws_ok($$select submit_offering_comment('screen-2','One too many',2,gen_random_uuid())$$,'PT429',null,
  'New comments are limited to five per ten minutes per author');
set local request.jwt.claim.sub='99622dfe-1801-4e8c-af2b-02282455aaae';
select is_empty($$select * from read_student_notes('commons-dining-hall','2040-01-06',25)$$,'Unverified users cannot see dashboard notes');
set local role anon;
select throws_ok($$select * from read_student_notes('commons-dining-hall','2040-01-06',25)$$,'42501',null,'Anonymous users cannot see notes');

reset role;
-- A technical problem deciding usefulness must never undo a clean moderation result.
create or replace function foodback_private.rate_comment_note(
  body text, dish_name text, out usefulness smallint, out evidence text
) returns record language plpgsql immutable set search_path = ''
as $$ begin raise exception 'Simulated local scoring failure'; end; $$;
create temp table failed_score_claim as select * from claim_comment_screening();
select finish_comment_screening(comment_id,lease_token,'publish') from failed_score_claim;
select is((select c.review_status from foodback_private.offering_comments c
  join failed_score_claim f on c.id=f.comment_id::bigint where c.note_score is null and c.note_evidence is null),
  'published','A local scoring failure leaves a screened comment published without a dashboard highlight');
select * from finish();
rollback;
