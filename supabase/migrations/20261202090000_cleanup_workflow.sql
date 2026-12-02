create type public.cleanup_status as enum ('open', 'pending_review', 'changes_requested', 'approved', 'rejected');
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.cleanups (
  id uuid primary key,
  reporter_id uuid not null references auth.users(id),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  before_photo text not null unique,
  categories text[] not null default '{}',
  status public.cleanup_status not null default 'open',
  current_submission_id uuid,
  created_at timestamptz not null default now()
);

create table public.participations (
  cleanup_id uuid not null references public.cleanups(id),
  user_id uuid not null references auth.users(id),
  joined_at timestamptz not null default now(),
  primary key (cleanup_id, user_id)
);
create index on public.participations (user_id);

create table public.submissions (
  id uuid primary key,
  cleanup_id uuid not null references public.cleanups(id),
  submitter_id uuid not null,
  after_photo text not null,
  disposal_note text not null check (char_length(btrim(disposal_note)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (cleanup_id, submitter_id) references public.participations (cleanup_id, user_id),
  unique (cleanup_id, id)
);
create index on public.submissions (after_photo);
alter table public.cleanups add foreign key (id, current_submission_id) references public.submissions (cleanup_id, id);

create table public.review_decisions (
  submission_id uuid primary key references public.submissions(id),
  reviewer_id uuid not null references auth.users(id),
  decision public.cleanup_status not null check (decision in ('approved', 'changes_requested', 'rejected')),
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);

create table public.reviewer_roles (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.cleanups enable row level security;
alter table public.participations enable row level security;
alter table public.submissions enable row level security;
alter table public.review_decisions enable row level security;
alter table public.reviewer_roles enable row level security;

revoke all on public.cleanups, public.participations, public.submissions,
  public.review_decisions, public.reviewer_roles from public, anon, authenticated;
grant select on public.cleanups, public.participations, public.submissions,
  public.review_decisions to authenticated;

-- The view has only the fields needed to draw the public map.
create view public.cleanup_map with (security_barrier = true) as
select id, latitude, longitude, status from public.cleanups;
revoke all on public.cleanup_map from public, anon, authenticated;
grant select on public.cleanup_map to anon, authenticated;

create function private.is_involved(p_cleanup uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cleanups where id = p_cleanup and reporter_id = auth.uid())
      or exists (select 1 from public.participations where cleanup_id = p_cleanup and user_id = auth.uid());
$$;

create function public.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.reviewer_roles where user_id = auth.uid());
$$;

create function private.can_review(p_cleanup uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_reviewer() and not private.is_involved(p_cleanup);
$$;

create function private.can_read_cleanup(p_cleanup uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_involved(p_cleanup) or (
    private.can_review(p_cleanup) and exists (
      select 1 from public.cleanups where id = p_cleanup and current_submission_id is not null
    )
  );
$$;

create function private.can_read_evidence(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_name, '/', 1) = auth.uid()::text
      or exists (select 1 from public.cleanups c where c.before_photo = p_name and private.can_read_cleanup(c.id))
      or exists (select 1 from public.submissions s where s.after_photo = p_name and private.can_read_cleanup(s.cleanup_id));
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_read_cleanup(uuid), private.can_read_evidence(text) to authenticated;
revoke all on function public.is_reviewer() from public, anon, authenticated;
grant execute on function public.is_reviewer() to authenticated;

create policy cleanup_read on public.cleanups for select to authenticated using (private.can_read_cleanup(id));
create policy participation_read on public.participations for select to authenticated using (user_id = auth.uid());
create policy submission_read on public.submissions for select to authenticated using (private.can_read_cleanup(cleanup_id));
create policy decision_read on public.review_decisions for select to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cleanup-evidence', 'cleanup-evidence', false, 10485760, array['image/jpeg','image/png','image/webp']);

create policy evidence_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'cleanup-evidence'
  and split_part(name, '/', 1) = auth.uid()::text
  and name ~ '^[0-9a-f-]{36}/(before|after)/[0-9a-f-]{36}$'
);
create policy evidence_read on storage.objects for select to authenticated using (
  bucket_id = 'cleanup-evidence' and private.can_read_evidence(name)
);

create function public.report_cleanup(p_id uuid, p_latitude double precision, p_longitude double precision, p_categories text[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  photo text := actor::text || '/before/' || p_id::text;
begin
  if actor is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if exists (select 1 from public.cleanups where id = p_id and reporter_id = actor) then return p_id; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'cleanup-evidence' and name = photo) then
    raise exception 'Before photo is missing';
  end if;
  if p_categories is null or array_position(p_categories, null) is not null or cardinality(p_categories) > 7
    or not (p_categories <@ array['Plastik','Glas','Metall','Papier/Pappe','Zigarettenstummel','Sonstiges','Unklar']) then
    raise exception 'Invalid categories';
  end if;
  insert into public.cleanups (id, reporter_id, latitude, longitude, before_photo, categories)
  values (p_id, actor, p_latitude, p_longitude, photo, p_categories)
  on conflict (id) do nothing;
  if not exists (select 1 from public.cleanups where id = p_id and reporter_id = actor) then
    raise exception 'Cleanup ID is in use';
  end if;
  return p_id;
end;
$$;

create function public.join_cleanup(p_cleanup uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  stage public.cleanup_status;
begin
  if actor is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select status into stage from public.cleanups where id = p_cleanup for update;
  if exists (select 1 from public.participations where cleanup_id = p_cleanup and user_id = actor) then return; end if;
  if stage is distinct from 'open'::public.cleanup_status then raise exception 'Cleanup is closed to new participants'; end if;
  insert into public.participations (cleanup_id, user_id) values (p_cleanup, actor)
    on conflict (cleanup_id, user_id) do nothing;
end;
$$;

create function public.submit_cleanup(p_cleanup uuid, p_id uuid, p_note text, p_new_photo boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cleanup public.cleanups%rowtype;
  former public.submissions%rowtype;
  photo text := actor::text || '/after/' || p_id::text;
begin
  if actor is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select * into cleanup from public.cleanups where id = p_cleanup for update;
  if not exists (select 1 from public.participations where cleanup_id = p_cleanup and user_id = actor) then
    raise exception 'Join this cleanup first' using errcode = '42501';
  end if;
  if exists (select 1 from public.submissions where id = p_id and cleanup_id = p_cleanup and submitter_id = actor) then
    return p_id;
  end if;
  if cleanup.status = 'changes_requested' then
    select * into former from public.submissions where id = cleanup.current_submission_id;
    if former.submitter_id is distinct from actor then
      raise exception 'Only the original submitter can respond' using errcode = '42501';
    end if;
    if not coalesce(p_new_photo, false) then photo := former.after_photo; end if;
  elsif cleanup.status <> 'open' then
    raise exception 'Cleanup cannot receive a submission right now';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'cleanup-evidence' and name = photo) then
    raise exception 'After photo is missing';
  end if;
  insert into public.submissions (id, cleanup_id, submitter_id, after_photo, disposal_note)
  values (p_id, p_cleanup, actor, photo, btrim(p_note));
  update public.cleanups set status = 'pending_review', current_submission_id = p_id where id = p_cleanup;
  return p_id;
end;
$$;

create function public.review_cleanup(p_cleanup uuid, p_submission uuid, p_decision public.cleanup_status, p_note text)
returns public.cleanup_status language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cleanup public.cleanups%rowtype;
  note text := btrim(coalesce(p_note, ''));
begin
  -- Join, submission and review use the same lock so authorization and status agree.
  select * into cleanup from public.cleanups where id = p_cleanup for update;
  if actor is null or cleanup.id is null or not private.can_review(p_cleanup) then
    raise exception 'Reviewer is not eligible' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'changes_requested', 'rejected') then
    raise exception 'Invalid review decision';
  end if;
  if cleanup.current_submission_id is null or cleanup.current_submission_id is distinct from p_submission then
    raise exception 'This submission is no longer current';
  end if;
  if cleanup.status = p_decision then return cleanup.status; end if;
  if cleanup.status <> 'pending_review' then raise exception 'This submission has already been reviewed'; end if;
  if p_decision <> 'approved' and note = '' then raise exception 'A review note is required'; end if;
  insert into public.review_decisions (submission_id, reviewer_id, decision, note)
  values (p_submission, actor, p_decision, note);
  update public.cleanups set status = p_decision where id = p_cleanup;
  return p_decision;
end;
$$;

revoke all on function public.report_cleanup(uuid, double precision, double precision, text[]),
  public.join_cleanup(uuid), public.submit_cleanup(uuid, uuid, text, boolean),
  public.review_cleanup(uuid, uuid, public.cleanup_status, text) from public, anon, authenticated;
grant execute on function public.report_cleanup(uuid, double precision, double precision, text[]),
  public.join_cleanup(uuid), public.submit_cleanup(uuid, uuid, text, boolean),
  public.review_cleanup(uuid, uuid, public.cleanup_status, text) to authenticated;

create function public.pending_reviews() returns setof public.cleanups
language sql stable security definer set search_path = '' as $$
  select c.* from public.cleanups c
  where c.status = 'pending_review' and private.can_review(c.id)
  order by c.created_at, c.id;
$$;
revoke all on function public.pending_reviews() from public, anon, authenticated;
grant execute on function public.pending_reviews() to authenticated;
