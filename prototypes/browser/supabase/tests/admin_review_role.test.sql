begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, aud, role, is_sso_user, is_anonymous) values
  ('00000000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000012', 'authenticated', 'authenticated', false, false);

insert into private.admin_review_roles (user_id) values ('00000000-0000-4000-8000-000000000011');
insert into public.reviewer_roles (user_id) values ('00000000-0000-4000-8000-000000000012');

insert into public.cleanups (id, reporter_id, latitude, longitude, before_photo, handling_level) values (
  '10000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000011', 50.77, 6.08,
  '00000000-0000-4000-8000-000000000011/before/10000000-0000-4000-8000-000000000011', 'individual'
);

insert into public.participations (cleanup_id, user_id) values
  ('10000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000011'),
  ('10000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000012');

insert into public.submissions (id, cleanup_id, submitter_id, after_photo, disposal_note) values (
  '20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000011/after/20000000-0000-4000-8000-000000000011', 'Used a glass container.'
);

update public.cleanups set status = 'pending_review', current_submission_id = '20000000-0000-4000-8000-000000000011'
where id = '10000000-0000-4000-8000-000000000011';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012', true);
select throws_ok($$ insert into private.admin_review_roles (user_id) values ('00000000-0000-4000-8000-000000000012') $$,
  '42501', 'permission denied for table admin_review_roles', 'A reviewer cannot grant admin access');
select is((select count(*) from pending_reviews() where id = '10000000-0000-4000-8000-000000000011'), 0::bigint,
  'A participating reviewer cannot see the submission in their queue');
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000011', 'approved', '') $$,
  '42501', 'Reviewer is not eligible', 'A participating reviewer cannot decide');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000011', true);
select ok(is_reviewer(), 'The app admits an admin to the review dashboard');
select is((select count(*) from pending_reviews() where id = '10000000-0000-4000-8000-000000000011'), 1::bigint,
  'The admin can see their submitted cleanup in the queue');
select lives_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000011', 'approved', '') $$,
  'The admin can approve a cleanup they reported and joined');
select lives_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000011', 'approved', '') $$,
  'Repeating an admin approval is safe');
select is((select count(*) from review_decisions where submission_id = '20000000-0000-4000-8000-000000000011' and decision = 'approved'),
  1::bigint, 'The recorded admin approval is unique');

select * from finish();
rollback;
