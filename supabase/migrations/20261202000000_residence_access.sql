-- Apply after schema.sql and fix_join_community.sql. Existing active memberships are preserved.
begin;
create table if not exists public.residence_access_requests (
  community_id uuid not null references public.communities on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
alter table public.residence_access_requests enable row level security;
revoke all on public.residence_access_requests from public, anon, authenticated;
grant select on public.residence_access_requests to authenticated;
drop policy if exists access_requests_read on public.residence_access_requests;
create policy access_requests_read on public.residence_access_requests for select to authenticated
using (auth.uid() = user_id or public.is_staff_or_admin());

drop policy if exists memberships_insert_authorized on public.community_memberships;
drop policy if exists memberships_update_self_or_staff on public.community_memberships;
drop policy if exists memberships_update_staff_only on public.community_memberships;
drop policy if exists memberships_insert_staff on public.community_memberships;
create policy memberships_insert_staff on public.community_memberships for insert to authenticated
with check (public.is_staff_or_admin());
drop policy if exists memberships_update_staff on public.community_memberships;
create policy memberships_update_staff on public.community_memberships for update to authenticated
using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

create or replace function public.request_residence_access(p_community_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  resident uuid := auth.uid();
begin
  if resident is null then raise exception 'Sign in to request access.'; end if;
  perform 1 from public.communities where id = p_community_id and is_verified for update;
  if not found then raise exception 'Residence unavailable.'; end if;
  if public.is_community_member(p_community_id) then return jsonb_build_object('status','joined'); end if;
  insert into public.residence_access_requests (community_id, user_id) values (p_community_id, resident)
    on conflict do nothing;
  return jsonb_build_object('status','pending');
end;
$$;

-- Older clients using join_community follow the same verification policy.
create or replace function public.join_community(p_community_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  select public.request_residence_access(p_community_id);
$$;

create or replace function public.leave_community(p_community_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to change your membership.'; end if;
  perform 1 from public.communities where id = p_community_id for update;
  delete from public.residence_access_requests where community_id = p_community_id and user_id = auth.uid();
  update public.community_memberships set is_active = false where community_id = p_community_id and user_id = auth.uid();
  update public.communities set active_member_count =
    (select count(*) from public.community_memberships where community_id = p_community_id and is_active) where id = p_community_id;
  return jsonb_build_object('status','left');
end;
$$;

create or replace function public.review_residence_access(p_community_id uuid, p_user_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff_or_admin() then raise exception 'Staff verification required.'; end if;
  perform 1 from public.communities where id = p_community_id for update;
  delete from public.residence_access_requests where community_id = p_community_id and user_id = p_user_id;
  if not found then return; end if;
  if p_approve then
    insert into public.community_memberships (community_id, user_id, is_active) values (p_community_id, p_user_id, true)
      on conflict (community_id, user_id) do update set is_active = true, joined_at = now();
    update public.communities set active_member_count =
      (select count(*) from public.community_memberships where community_id = p_community_id and is_active) where id = p_community_id;
  end if;
end;
$$;
revoke all on function public.request_residence_access(uuid), public.join_community(uuid), public.leave_community(uuid),
  public.review_residence_access(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.request_residence_access(uuid), public.join_community(uuid), public.leave_community(uuid),
  public.review_residence_access(uuid,uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
