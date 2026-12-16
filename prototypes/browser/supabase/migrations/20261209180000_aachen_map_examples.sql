create view public.aachen_map_examples with (security_barrier = true) as
select distinct on (report_key) report_key as id, latitude, longitude, description
from public.aachen_report_photos
order by report_key, imported_at desc, storage_path;

revoke all on public.aachen_map_examples from public, anon, authenticated;
grant select on public.aachen_map_examples to anon, authenticated;

create function public.aachen_example_photos(p_example text) returns table (path text)
language sql stable security definer set search_path = '' as $$
  select storage_path
  from public.aachen_report_photos
  where report_key = p_example and public.is_reviewer()
  order by storage_path;
$$;

create function private.can_read_aachen_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_reviewer() and exists (
    select 1 from public.aachen_report_photos where storage_path = p_path
  );
$$;

revoke all on function public.aachen_example_photos(text), private.can_read_aachen_photo(text) from public, anon, authenticated;
grant execute on function public.aachen_example_photos(text), private.can_read_aachen_photo(text) to authenticated;

create policy aachen_report_photo_read on storage.objects for select to authenticated using (
  bucket_id = 'aachen-report-photos' and private.can_read_aachen_photo(name)
);
