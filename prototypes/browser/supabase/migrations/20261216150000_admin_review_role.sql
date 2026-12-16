create table private.admin_review_roles (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table private.admin_review_roles enable row level security;
revoke all on private.admin_review_roles from public, anon, authenticated;

create function private.is_review_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admin_review_roles where user_id = auth.uid());
$$;

revoke all on function private.is_review_admin() from public, anon, authenticated;

create or replace function public.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_review_admin()
      or exists (select 1 from public.reviewer_roles where user_id = auth.uid());
$$;

create or replace function private.can_review(p_cleanup uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_review_admin()
      or (public.is_reviewer() and not private.is_involved(p_cleanup));
$$;
