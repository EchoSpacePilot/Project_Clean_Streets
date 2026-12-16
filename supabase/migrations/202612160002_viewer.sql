create function public.current_viewer() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('display_name', coalesce(p.display_name, 'Clean Helper'), 'reviewer', private.is_reviewer(),
    'leaderboard_opt_in', coalesce(p.leaderboard_opt_in, false))
  from (select auth.uid() as id) a left join public.profiles p on p.id = a.id;
$$;
create function public.my_approved_participations() returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.participations p join public.cleanups c on c.id = p.cleanup_id
  where p.user_id = auth.uid() and c.status = 'approved';
$$;
revoke all on function public.current_viewer(), public.my_approved_participations() from public, anon;
grant execute on function public.current_viewer(), public.my_approved_participations() to authenticated;
