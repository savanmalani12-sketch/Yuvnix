-- Apply after residence_access.sql. The existing community pin is the gate reference.
begin;
alter table public.community_memberships add column if not exists location_verified_at timestamptz;

create or replace function public.join_residence_at_gate(
  p_community_id uuid, p_latitude double precision, p_longitude double precision,
  p_accuracy_m double precision
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  resident uuid := auth.uid();
  building public.communities%rowtype;
  haversine double precision;
  distance_m double precision;
begin
  if resident is null then raise exception 'Sign in to join this residence.'; end if;
  select * into building from public.communities where id = p_community_id and is_verified for update;
  if not found then raise exception 'Residence unavailable.'; end if;
  if public.is_community_member(p_community_id) then return jsonb_build_object('status','joined'); end if;

  if building.latitude is null or building.longitude is null or
     building.latitude not between -90 and 90 or building.longitude not between -180 and 180 then
    raise exception 'This residence needs a gate pin before you can join.';
  end if;
  if p_latitude is null or p_longitude is null or p_accuracy_m is null or
     p_latitude not between -90 and 90 or p_longitude not between -180 and 180 or
     not (p_accuracy_m > 0 and p_accuracy_m <= 60) then
    raise exception 'A more precise location is needed. Step outside near the main gate and try again.';
  end if;
  haversine := sin(radians(p_latitude - building.latitude)/2)^2 +
    cos(radians(building.latitude))*cos(radians(p_latitude))*sin(radians(p_longitude - building.longitude)/2)^2;
  distance_m := 12742000 * asin(sqrt(least(1.0, greatest(0.0, haversine))));
  if distance_m > 60.000000001 then
    raise exception 'You are outside the joining area. Move within 60 m of the main gate and try again.';
  end if;

  insert into public.community_memberships (community_id,user_id,is_active,joined_at,location_verified_at)
  values (p_community_id,resident,true,now(),now())
  on conflict (community_id,user_id) do update set is_active = true, joined_at = now(), location_verified_at = now();
  delete from public.residence_access_requests where community_id = p_community_id and user_id = resident;
  update public.communities set active_member_count = (
    select count(*) from public.community_memberships where community_id = p_community_id and is_active
  ) where id = p_community_id;
  return jsonb_build_object('status','joined');
end;
$$;

-- Older clients must open the new location flow before creating or reactivating a membership.
create or replace function public.join_community(p_community_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  if public.is_community_member(p_community_id) then return jsonb_build_object('status','joined'); end if;
  raise exception 'Refresh Yuvnix and check your location to join this residence.';
end;
$$;
create or replace function public.request_residence_access(p_community_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  select public.join_community(p_community_id);
$$;

revoke insert, update on public.community_memberships from authenticated, anon, public;
revoke execute on function public.review_residence_access(uuid,uuid,boolean) from public, anon, authenticated;
revoke all on function public.join_residence_at_gate(uuid,double precision,double precision,double precision) from public, anon;
grant execute on function public.join_residence_at_gate(uuid,double precision,double precision,double precision) to authenticated;
notify pgrst, 'reload schema';
commit;
