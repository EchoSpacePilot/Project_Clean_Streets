-- All application writes go through narrowly scoped RPCs. Review roles are not profile data.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 40),
  leaderboard_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);
create table private.reviewers (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.cleanups (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id),
  title text not null check (char_length(title) between 5 and 100),
  description text not null check (char_length(description) between 10 and 1500),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  before_path text not null unique,
  status text not null default 'hazard_review' check (status in ('hazard_review','open','in_progress','pending_review','needs_info','approved','rejected')),
  analysis jsonb,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint approval_consistent check ((status = 'approved') = (approved_at is not null))
);
create table public.participations (
  cleanup_id uuid not null references public.cleanups(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  joined_at timestamptz not null default now(),
  primary key (cleanup_id, user_id)
);
create table public.submissions (
  cleanup_id uuid primary key references public.cleanups(id) on delete cascade,
  submitter_id uuid not null references auth.users(id),
  after_path text not null,
  disposal_note text not null check (char_length(disposal_note) between 10 and 1500),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.review_events (
  id uuid primary key default gen_random_uuid(),
  cleanup_id uuid not null references public.cleanups(id),
  reviewer_id uuid not null references auth.users(id),
  decision text not null check (decision in ('approve','needs_info','reject','release_report')),
  reason text not null check (char_length(reason) between 5 and 1500),
  created_at timestamptz not null default now()
);
create index cleanups_status on public.cleanups(status);
create index participations_user on public.participations(user_id);
create index review_events_cleanup on public.review_events(cleanup_id, created_at desc);

create function private.is_reviewer() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.reviewers where user_id = auth.uid());
$$;
create function private.is_participant(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.participations where cleanup_id = target and user_id = auth.uid());
$$;
create function private.can_read_evidence(target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists(
    select 1 from public.cleanups c where c.id = target and
    (c.reporter_id = auth.uid() or private.is_participant(target) or private.is_reviewer())
  );
$$;
create function private.can_read_object(object_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    split_part(object_name, '/', 1) = auth.uid()::text
    or exists(select 1 from public.cleanups c where c.before_path = object_name and private.can_read_evidence(c.id))
    or exists(select 1 from public.submissions s where s.after_path = object_name and private.can_read_evidence(s.cleanup_id))
  );
$$;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

alter table public.profiles enable row level security;
alter table private.reviewers enable row level security;
alter table public.cleanups enable row level security;
alter table public.participations enable row level security;
alter table public.submissions enable row level security;
alter table public.review_events enable row level security;
revoke all on public.profiles, public.cleanups, public.participations, public.submissions, public.review_events from anon, authenticated;
grant select on public.profiles, public.cleanups, public.participations, public.submissions, public.review_events to authenticated;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());
create policy evidence_cleanup on public.cleanups for select to authenticated using (private.can_read_evidence(id));
create policy own_or_review_participations on public.participations for select to authenticated using (user_id = auth.uid() or private.is_reviewer());
create policy evidence_submission on public.submissions for select to authenticated using (private.can_read_evidence(cleanup_id));
create policy evidence_decisions on public.review_events for select to authenticated using (private.can_read_evidence(cleanup_id));

-- Owner-executed views intentionally expose only these public map/aggregate fields.
create view public.cleanup_map with (security_barrier = true) as
  select c.id, c.title, c.description, c.latitude, c.longitude, c.status, c.created_at,
    (select count(*)::integer from public.participations p where p.cleanup_id = c.id) as participant_count
  from public.cleanups c where c.status <> 'rejected';
create view public.community_stats with (security_barrier = true) as
  select count(*)::integer as approved_cleanups from public.cleanups where status = 'approved';
create view public.leaderboard with (security_barrier = true) as
  select p.display_name, count(*)::integer as approved_participations
  from public.profiles p join public.participations a on a.user_id = p.id
  join public.cleanups c on c.id = a.cleanup_id and c.status = 'approved'
  where p.leaderboard_opt_in group by p.id, p.display_name;
grant select on public.cleanup_map, public.community_stats, public.leaderboard to anon, authenticated;

create function public.save_profile(p_display_name text, p_leaderboard_opt_in boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  insert into public.profiles(id, display_name, leaderboard_opt_in)
    values(auth.uid(), trim(p_display_name), p_leaderboard_opt_in)
    on conflict(id) do update set display_name = excluded.display_name, leaderboard_opt_in = excluded.leaderboard_opt_in;
end;
$$;

create function public.create_cleanup(p_title text, p_description text, p_latitude double precision, p_longitude double precision, p_before_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if auth.uid() is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if split_part(p_before_path, '/', 1) <> auth.uid()::text or not exists(
    select 1 from storage.objects where bucket_id = 'evidence' and name = p_before_path
  ) then raise exception 'Upload the before-photo first' using errcode = '22023'; end if;
  insert into public.cleanups(reporter_id, title, description, latitude, longitude, before_path)
    values(auth.uid(), trim(p_title), trim(p_description), p_latitude, p_longitude, p_before_path)
    on conflict(before_path) do nothing returning id into result;
  if result is null then
    select id into result from public.cleanups where before_path = p_before_path and reporter_id = auth.uid();
  end if;
  return result;
end;
$$;

create function public.join_cleanup(p_cleanup_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare current_status text;
begin
  if auth.uid() is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select status into current_status from public.cleanups where id = p_cleanup_id for update;
  if current_status is null then raise exception 'Cleanup not found' using errcode = '22023'; end if;
  if private.is_participant(p_cleanup_id) then return; end if;
  if current_status not in ('open','in_progress') then raise exception 'This cleanup is not open for joining' using errcode = '22023'; end if;
  insert into public.participations(cleanup_id, user_id) values(p_cleanup_id, auth.uid()) on conflict do nothing;
  update public.cleanups set status = 'in_progress' where id = p_cleanup_id;
end;
$$;

create function public.submit_cleanup(p_cleanup_id uuid, p_after_path text, p_disposal_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare current_status text; existing public.submissions;
begin
  select status into current_status from public.cleanups where id = p_cleanup_id for update;
  if not private.is_participant(p_cleanup_id) then raise exception 'Participation required' using errcode = '42501'; end if;
  if split_part(p_after_path, '/', 1) <> auth.uid()::text or not exists(
    select 1 from storage.objects where bucket_id = 'evidence' and name = p_after_path
  ) then raise exception 'Upload the after-photo first' using errcode = '22023'; end if;
  if char_length(trim(p_disposal_note)) not between 10 and 1500 then raise exception 'A disposal note is required' using errcode = '22023'; end if;
  select * into existing from public.submissions where cleanup_id = p_cleanup_id;
  if current_status = 'pending_review' and existing.submitter_id = auth.uid() and existing.after_path = p_after_path and existing.disposal_note = trim(p_disposal_note) then return; end if;
  if current_status not in ('in_progress','needs_info') then raise exception 'Submission is not currently allowed' using errcode = '22023'; end if;
  if current_status = 'needs_info' and existing.submitter_id <> auth.uid() then raise exception 'Only the submitter can respond' using errcode = '42501'; end if;
  insert into public.submissions(cleanup_id, submitter_id, after_path, disposal_note)
    values(p_cleanup_id, auth.uid(), p_after_path, trim(p_disposal_note))
    on conflict(cleanup_id) do update set after_path = excluded.after_path, disposal_note = excluded.disposal_note,
      revision = public.submissions.revision + 1, updated_at = now();
  update public.cleanups set status = 'pending_review' where id = p_cleanup_id;
end;
$$;

create function public.review_cleanup(p_cleanup_id uuid, p_decision text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare target public.cleanups;
begin
  select * into target from public.cleanups where id = p_cleanup_id for update;
  if target.id is null then raise exception 'Cleanup not found' using errcode = '22023'; end if;
  if not private.is_reviewer() or target.reporter_id = auth.uid() or private.is_participant(p_cleanup_id)
    then raise exception 'Independent reviewer required' using errcode = '42501'; end if;
  if char_length(trim(p_reason)) not between 5 and 1500 then raise exception 'A review reason is required' using errcode = '22023'; end if;
  if target.status = 'approved' and p_decision = 'approve' then return; end if;
  if p_decision = 'release_report' then
    if target.status <> 'hazard_review' then raise exception 'Report is not awaiting safety review' using errcode = '22023'; end if;
    update public.cleanups set status = 'open' where id = p_cleanup_id;
  elsif p_decision = 'approve' then
    if target.status <> 'pending_review' then raise exception 'Complete evidence is required' using errcode = '22023'; end if;
    if not exists(select 1 from public.submissions where cleanup_id = p_cleanup_id) then raise exception 'Missing submission' using errcode = '22023'; end if;
    update public.cleanups set status = 'approved', approved_at = now() where id = p_cleanup_id;
  elsif p_decision = 'needs_info' then
    if target.status <> 'pending_review' then raise exception 'No submission awaiting review' using errcode = '22023'; end if;
    update public.cleanups set status = 'needs_info' where id = p_cleanup_id;
  elsif p_decision = 'reject' then
    if target.status not in ('hazard_review','pending_review') then raise exception 'Not awaiting review' using errcode = '22023'; end if;
    update public.cleanups set status = 'rejected' where id = p_cleanup_id;
  else raise exception 'Unknown review decision' using errcode = '22023'; end if;
  insert into public.review_events(cleanup_id, reviewer_id, decision, reason) values(p_cleanup_id, auth.uid(), p_decision, trim(p_reason));
end;
$$;

-- Only the trusted API can record model findings. The model cannot approve cleanups.
create function public.record_screening(p_cleanup_id uuid, p_analysis jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_analysis->>'task' <> 'screening' or p_analysis->>'schemaVersion' <> '1' then raise exception 'Invalid analysis'; end if;
  update public.cleanups set analysis = p_analysis, status = case
    when p_analysis->>'source' = 'model' and p_analysis->>'outcome' = 'no_hazard_detected' then 'open'
    else 'hazard_review' end
    where id = p_cleanup_id and status = 'hazard_review' and analysis is null;
end;
$$;
revoke all on function public.record_screening(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.record_screening(uuid,jsonb) to service_role;
revoke all on function public.save_profile(text,boolean), public.create_cleanup(text,text,double precision,double precision,text),
  public.join_cleanup(uuid), public.submit_cleanup(uuid,text,text), public.review_cleanup(uuid,text,text) from public, anon;
grant execute on function public.save_profile(text,boolean), public.create_cleanup(text,text,double precision,double precision,text),
  public.join_cleanup(uuid), public.submit_cleanup(uuid,text,text), public.review_cleanup(uuid,text,text) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values('evidence','evidence',false,8388608,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy evidence_read on storage.objects for select to authenticated
  using(bucket_id = 'evidence' and private.can_read_object(name));
create policy evidence_upload on storage.objects for insert to authenticated
  with check(bucket_id = 'evidence' and split_part(name, '/', 1) = auth.uid()::text);
-- Evidence is immutable: no client UPDATE/DELETE policy. Each upload gets a new object path.
