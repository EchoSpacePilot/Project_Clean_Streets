begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

insert into auth.users (id, aud, role, is_sso_user, is_anonymous) values
  ('00000000-0000-4000-8000-000000000021', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000022', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000023', 'authenticated', 'authenticated', false, false);

insert into public.reviewer_roles (user_id) values ('00000000-0000-4000-8000-000000000023');

insert into public.cleanups (id, reporter_id, latitude, longitude, before_photo, handling_level) values (
  '10000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000021', 50.77, 6.08,
  '00000000-0000-4000-8000-000000000021/before/10000000-0000-4000-8000-000000000021', 'individual'
);

insert into public.participations (cleanup_id, user_id) values
  ('10000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000021');

insert into public.submissions (id, cleanup_id, submitter_id, after_photo, disposal_note) values (
  '20000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000021',
  '00000000-0000-4000-8000-000000000021',
  '00000000-0000-4000-8000-000000000021/after/20000000-0000-4000-8000-000000000021', 'Glass container.'
);

update public.cleanups set status = 'pending_review', current_submission_id = '20000000-0000-4000-8000-000000000021'
where id = '10000000-0000-4000-8000-000000000021';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000023', true);
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000021', 'rejected', '') $$,
  'P0001', 'A review note is required', 'A rejection still requires a reason');
select is(review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000021', 'rejected', 'Litter remains.')::text,
  'open', 'Rejecting a submission returns the reopened cleanup status');
select is(review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000021', 'rejected', 'Litter remains.')::text,
  'open', 'Retrying the rejection succeeds without changing the cleanup');
select is((select count(*) from pending_reviews() where id = '10000000-0000-4000-8000-000000000021'), 0::bigint,
  'The rejected submission leaves the review queue');
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000021', 'approved', '') $$,
  'P0001', 'This submission has already been reviewed', 'A reviewer cannot approve an already rejected submission');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000021', true);
select is((select note from review_decisions where submission_id = '20000000-0000-4000-8000-000000000021'),
  'Litter remains.', 'The original submitter can still read the reason for rejection');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is((select status::text from cleanup_map where id = '10000000-0000-4000-8000-000000000021'), 'open',
  'The public map shows the spot as open again');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000022', true);
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000021') $$, 'A different volunteer can join the reopened cleanup');
insert into storage.objects (bucket_id, name) values (
  'cleanup-evidence', '00000000-0000-4000-8000-000000000022/after/20000000-0000-4000-8000-000000000022'
);
select lives_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000022', 'Separated the waste.', true) $$,
  'The new volunteer can submit their own evidence');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000023', true);
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000021', 'rejected', 'Litter remains.') $$,
  'P0001', 'This submission is no longer current', 'A delayed retry cannot reopen a newer submission');
select is(review_cleanup('10000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000022', 'approved', '')::text,
  'approved', 'The replacement submission can be approved');
select is((select count(*) from review_decisions where submission_id = '20000000-0000-4000-8000-000000000021' and decision = 'rejected'),
  1::bigint, 'The original rejection is preserved exactly once');
select is((select count(*) from cleanup_map where id = '10000000-0000-4000-8000-000000000021' and status = 'approved'),
  1::bigint, 'The spot is counted as a single completed cleanup');

select * from finish();
rollback;
