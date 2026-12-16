begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(10);

insert into auth.users (id, aud, role, is_sso_user, is_anonymous)
values ('00000000-0000-4000-8000-000000000031', 'authenticated', 'authenticated', false, false);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000031', true);

insert into storage.objects (bucket_id, name)
select 'cleanup-evidence', '00000000-0000-4000-8000-000000000031/before/' || id
from (values
  ('10000000-0000-4000-8000-000000000031'), ('10000000-0000-4000-8000-000000000032'),
  ('10000000-0000-4000-8000-000000000033'), ('10000000-0000-4000-8000-000000000034'),
  ('10000000-0000-4000-8000-000000000035'), ('10000000-0000-4000-8000-000000000036')
) as reports(id);

select report_cleanup('10000000-0000-4000-8000-000000000031', 50.77, 6.08, '{}', 'small', 'small');
select report_cleanup('10000000-0000-4000-8000-000000000032', 50.77, 6.08, '{}', 'small', 'many');
select report_cleanup('10000000-0000-4000-8000-000000000033', 50.77, 6.08, '{}', 'small', 'hazard');
select report_cleanup('10000000-0000-4000-8000-000000000034', 50.77, 6.08, '{}', 'bulky', 'small');
select report_cleanup('10000000-0000-4000-8000-000000000035', 50.77, 6.08, '{}', 'small', 'uncertain');
select report_cleanup('10000000-0000-4000-8000-000000000036', 50.77, 6.08, '{}');

select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000031'),
  'individual', 'An ordinary small report is assigned to an individual');
select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000032'),
  'team', 'A large quantity of small objects is assigned to a team');
select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000033'),
  'specialist', 'An image warning takes priority over a small-items observation');
select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000034'),
  'specialist', 'A bulky-item observation takes priority over the image result');
select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000035'),
  'specialist', 'An inconclusive image is referred to specialists');
select is((select handling_level from cleanup_map where id = '10000000-0000-4000-8000-000000000036'),
  'specialist', 'Reports from older clients are referred to specialists');
select throws_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000033') $$,
  '42501', 'Diese Müllstelle ist für eine Fachstelle vorgesehen.', 'Volunteers cannot join specialist cases');
select lives_ok($$ select join_cleanup('10000000-0000-4000-8000-000000000032') $$,
  'A team report remains joinable');

-- Simulate a participation already saved before a spot was assigned to a specialist.
reset role;
update public.cleanups set handling_level = 'specialist' where id = '10000000-0000-4000-8000-000000000032';
set local role authenticated;
insert into storage.objects (bucket_id, name) values (
  'cleanup-evidence', '00000000-0000-4000-8000-000000000031/after/20000000-0000-4000-8000-000000000032'
);
select throws_ok($$ select submit_cleanup('10000000-0000-4000-8000-000000000032',
  '20000000-0000-4000-8000-000000000032', 'Attempted disposal.', true) $$,
  '42501', 'Diese Müllstelle ist für eine Fachstelle vorgesehen.', 'Existing participants cannot submit on a specialist case');
select is((select status::text from cleanup_map where id = '10000000-0000-4000-8000-000000000032'),
  'open', 'A blocked submission cannot move a specialist case to review');

select * from finish();
rollback;
