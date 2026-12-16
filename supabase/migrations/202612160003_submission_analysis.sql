alter table public.submissions add column analysis jsonb;

create function private.clear_replaced_photo_analysis() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.after_path is distinct from old.after_path then new.analysis = null; end if;
  return new;
end;
$$;
revoke all on function private.clear_replaced_photo_analysis() from public, anon, authenticated;
create trigger clear_replaced_photo_analysis before update of after_path on public.submissions
  for each row execute function private.clear_replaced_photo_analysis();

create function public.record_submission_analysis(p_cleanup_id uuid, p_after_path text, p_analysis jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_analysis->>'task' is distinct from 'cleanup_review' or p_analysis->>'schemaVersion' is distinct from '1' then
    raise exception 'Invalid analysis';
  end if;
  -- A delayed result for an older photo must not replace the current revision's finding.
  update public.submissions set analysis = p_analysis
    where cleanup_id = p_cleanup_id and after_path = p_after_path;
end;
$$;
revoke all on function public.record_submission_analysis(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.record_submission_analysis(uuid,text,jsonb) to service_role;
