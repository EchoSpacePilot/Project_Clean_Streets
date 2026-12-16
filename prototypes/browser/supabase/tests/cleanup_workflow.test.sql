begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(39);

insert into auth.users (id, aud, role, is_sso_user, is_anonymous) values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', false, false),
  ('00000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', false, false);

insert into public.reviewer_roles (user_id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000005');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select throws_ok($$ select report_cleanup('10000000-0000-4000-8000-000000000001', 50.77, 6.08, '{}', 'small', 'small') $$,
  'P0001', 'Before photo is missing', 'Report requires a saved photo');
select lives_ok($$ insert into storage.objects (bucket_id, name) values
  ('cleanup-evidence', '00000000-0000-4000-8000-000000000001/before/10000000-0000-4000-8000-000000000001') $$,
  'Reporter can stage an image in their own folder');
select lives_ok($$ select report_cleanup('10000000-0000-4000-8000-000000000001', 50.77, 6.08, '{Glas}', 'small', 'small') $$,
  'Signed-in reporter can create a cleanup');
select lives_ok($$ select report_cleanup('10000000-0000-4000-8000-000000000001', 50.77, 6.08, '{Glas}', 'small', 'small') $$,
  'Repeating a report is safe');
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000001') $$,
  'Reporter may join');
select throws_ok($$ update cleanups set status = 'approved' $$,
  '42501', 'permission denied for table cleanups', 'Authenticated users cannot change status directly');
select throws_ok($$ insert into reviewer_roles values ('00000000-0000-4000-8000-000000000003') $$,
  '42501', 'permission denied for table reviewer_roles', 'Clients cannot grant reviewer privileges');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select is((select count(*) from cleanup_map), 1::bigint, 'Guests can browse the public pin');
select is((select array_agg(key order by key) from cleanup_map c cross join lateral jsonb_object_keys(to_jsonb(c)) as key),
  array['handling_level','id','latitude','longitude','status'], 'The public pin only exposes map fields');
select throws_ok($$ select before_photo from cleanups $$,
  '42501', 'permission denied for table cleanups', 'Guests cannot read private cleanup data');
select is((select count(*) from storage.objects where bucket_id = 'cleanup-evidence'), 0::bigint, 'Guests cannot read private images');
select throws_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000001') $$,
  '42501', 'permission denied for function join_cleanup', 'Guests cannot join');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select is((select count(*) from storage.objects where bucket_id = 'cleanup-evidence'), 0::bigint,
  'A reviewer cannot view a report that has no submission');
select throws_ok($$ insert into storage.objects (bucket_id, name) values
  ('cleanup-evidence', '00000000-0000-4000-8000-000000000001/after/20000000-0000-4000-8000-000000000001') $$,
  '42501', 'new row violates row-level security policy for table "objects"', 'Storage denies writes into another user folder');
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000001') $$, 'A second volunteer can join');
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000001') $$, 'The same volunteer can retry joining');
select is((select count(*) from participations), 1::bigint, 'The repeated join creates one row for that volunteer');
select is((select count(*) from storage.objects where bucket_id = 'cleanup-evidence'), 1::bigint,
  'A participant can read the referenced before-photo');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000001') $$, 'A third distinct volunteer can join');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select throws_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Recycling centre', true) $$,
  'P0001', 'After photo is missing', 'An interrupted upload cannot move the cleanup to review');
select is((select status::text from cleanup_map), 'open', 'The cleanup remains retryable');
insert into storage.objects (bucket_id, name)
values ('cleanup-evidence', '00000000-0000-4000-8000-000000000002/after/20000000-0000-4000-8000-000000000001');
select throws_like($$ select submit_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', '', true) $$, '%check constraint%', 'A disposal note is required');
select lives_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'Recycling centre', true) $$, 'Photo and note create a pending submission');
select lives_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'Recycling centre', true) $$, 'Retrying a submission returns the same result');
select is((select count(*) from submissions), 1::bigint, 'Only one initial submission was saved');
select is((select count(*) from pending_reviews()), 0::bigint, 'Participants do not see their work in the reviewer queue');
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'approved', '') $$,
  '42501', 'Reviewer is not eligible', 'A participant with a reviewer grant cannot approve');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'approved', '') $$,
  '42501', 'Reviewer is not eligible', 'A reporter with a reviewer grant cannot approve');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
select is((select count(*) from pending_reviews()), 1::bigint, 'An independent reviewer sees one pending submission');
select is((select count(*) from storage.objects where bucket_id = 'cleanup-evidence'), 2::bigint,
  'An independent reviewer can see both referenced photos');
select lives_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'changes_requested', 'Where did the glass go?') $$, 'Reviewer can request more information');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
select throws_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002', 'Added detail', false) $$,
  '42501', 'Only the original submitter can respond', 'A different participant cannot reply');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select lives_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002', 'Glass went to the glass container.', false) $$,
  'The original submitter can respond using the saved photo');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000004', true);
select throws_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001', 'approved', '') $$,
  'P0001', 'This submission is no longer current', 'A reviewer cannot approve an obsolete revision');
select lives_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002', 'approved', '') $$, 'The current revision can be approved');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000005', true);
select lives_ok($$ select review_cleanup('10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002', 'approved', '') $$, 'A repeated approval is idempotent');

reset role;
select is((select count(*) from review_decisions where decision = 'approved'), 1::bigint, 'Only one approval is recorded');
select is((select count(*) from cleanup_map where status = 'approved'), 1::bigint, 'Only one public completion is counted');
select is((select count(*) from participations), 3::bigint, 'Three participants produce three rows');
select * from finish();
rollback;
