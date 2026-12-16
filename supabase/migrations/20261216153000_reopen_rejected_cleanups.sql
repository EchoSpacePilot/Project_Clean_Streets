create or replace function public.review_cleanup(p_cleanup uuid, p_submission uuid, p_decision public.cleanup_status, p_note text)
returns public.cleanup_status language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cleanup public.cleanups%rowtype;
  note text := btrim(coalesce(p_note, ''));
  next_status public.cleanup_status;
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
  if p_decision = 'rejected' and cleanup.status = 'open' and exists (
    select 1 from public.review_decisions where submission_id = p_submission and decision = 'rejected'
  ) then return cleanup.status; end if;
  if cleanup.status <> 'pending_review' then raise exception 'This submission has already been reviewed'; end if;
  if p_decision <> 'approved' and note = '' then raise exception 'A review note is required'; end if;

  insert into public.review_decisions (submission_id, reviewer_id, decision, note)
  values (p_submission, actor, p_decision, note);

  next_status := case when p_decision = 'rejected' then 'open'::public.cleanup_status else p_decision end;
  -- Retain the latest submission so the original submitter can read the decision.
  update public.cleanups set status = next_status where id = p_cleanup;
  return next_status;
end;
$$;

update public.cleanups c set status = 'open'
where c.status = 'rejected' and exists (
  select 1 from public.review_decisions d where d.submission_id = c.current_submission_id and d.decision = 'rejected'
);
