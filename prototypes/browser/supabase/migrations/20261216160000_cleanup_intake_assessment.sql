alter table public.cleanups add column handling_level text
  check (handling_level in ('individual', 'team', 'specialist'));

alter table public.cleanups alter column handling_level set default 'specialist';

create or replace view public.cleanup_map with (security_barrier = true) as
select id, latitude, longitude, status, handling_level from public.cleanups;

create function public.report_cleanup(
  p_id uuid, p_latitude double precision, p_longitude double precision, p_categories text[],
  p_observation text, p_image_assessment text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  photo text := actor::text || '/before/' || p_id::text;
  handling text;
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
  if p_observation is null or p_observation not in ('small', 'many', 'bulky', 'hazard', 'unknown')
    or p_image_assessment is null or p_image_assessment not in ('small', 'many', 'bulky', 'hazard', 'uncertain') then
    raise exception 'Invalid cleanup assessment';
  end if;

  handling := case
    when p_observation in ('bulky', 'hazard', 'unknown') or p_image_assessment in ('bulky', 'hazard', 'uncertain') then 'specialist'
    when p_observation = 'many' or p_image_assessment = 'many' then 'team'
    else 'individual'
  end;
  insert into public.cleanups (id, reporter_id, latitude, longitude, before_photo, categories, handling_level)
  values (p_id, actor, p_latitude, p_longitude, photo, p_categories, handling)
  on conflict (id) do nothing;
  if not exists (select 1 from public.cleanups where id = p_id and reporter_id = actor) then
    raise exception 'Cleanup ID is in use';
  end if;
  return p_id;
end;
$$;

create or replace function public.report_cleanup(p_id uuid, p_latitude double precision, p_longitude double precision, p_categories text[])
returns uuid language sql security definer set search_path = '' as $$
  select public.report_cleanup(p_id, p_latitude, p_longitude, p_categories, 'unknown', 'uncertain');
$$;

revoke all on function public.report_cleanup(uuid, double precision, double precision, text[], text, text) from public, anon, authenticated;
grant execute on function public.report_cleanup(uuid, double precision, double precision, text[], text, text) to authenticated;

create function private.require_volunteer_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  handling text;
begin
  select handling_level into handling from public.cleanups where id = new.cleanup_id for update;
  if handling = 'specialist' then
    raise exception 'Diese Müllstelle ist für eine Fachstelle vorgesehen.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.require_volunteer_cleanup() from public, anon, authenticated;

create trigger require_volunteer_participation before insert on public.participations
for each row execute function private.require_volunteer_cleanup();

create trigger require_volunteer_submission before insert on public.submissions
for each row execute function private.require_volunteer_cleanup();
