-- Apply after schema.sql and cart_features_and_notifications.sql.
begin;

create table public.residence_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  kind text not null check (kind in ('cart','ride','suggestion','ask','notice')),
  title text,
  body text not null default '' check (length(body) <= 1200),
  cart_id uuid unique references public.group_carts on delete cascade,
  ride_id uuid unique references public.shared_rides on delete cascade,
  created_at timestamptz not null default now(),
  check (
    (kind = 'cart' and cart_id is not null and ride_id is null) or
    (kind = 'ride' and ride_id is not null and cart_id is null) or
    (kind in ('suggestion','ask','notice') and cart_id is null and ride_id is null
      and title is not null and length(trim(title)) between 1 and 120)
  )
);
create index residence_posts_by_building on public.residence_posts (community_id, created_at desc);

create table public.residence_votes (
  post_id uuid not null references public.residence_posts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (post_id, user_id)
);

create table public.residence_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.residence_posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1200),
  parent_id uuid,
  created_at timestamptz not null default now(),
  unique (post_id, id),
  foreign key (post_id, parent_id) references public.residence_replies(post_id, id) on delete cascade
);
create index residence_replies_by_post on public.residence_replies (post_id, created_at);

-- Derive order and ride posts from their source transactions, including pre-existing rows.
create function public.attach_residence_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'group_carts' then
    insert into public.residence_posts (community_id, author_id, kind, cart_id, created_at)
    values (new.community_id, new.created_by_user_id, 'cart', new.id, new.created_at);
  elsif tg_table_name = 'shared_rides' then
    insert into public.residence_posts (community_id, author_id, kind, ride_id, created_at)
    values (new.community_id, new.created_by_user_id, 'ride', new.id, new.created_at);
  end if;
  return new;
end;
$$;
revoke all on function public.attach_residence_post() from public, anon, authenticated;
create trigger group_cart_feed after insert on public.group_carts for each row execute function public.attach_residence_post();
create trigger shared_ride_feed after insert on public.shared_rides for each row execute function public.attach_residence_post();

insert into public.residence_posts (community_id, author_id, kind, cart_id, created_at)
select community_id, created_by_user_id, 'cart', id, created_at from public.group_carts;
insert into public.residence_posts (community_id, author_id, kind, ride_id, created_at)
select community_id, created_by_user_id, 'ride', id, created_at from public.shared_rides;

alter table public.residence_posts enable row level security;
alter table public.residence_votes enable row level security;
alter table public.residence_replies enable row level security;
revoke all on public.residence_posts, public.residence_votes, public.residence_replies from public, anon, authenticated;
grant select on public.residence_posts, public.residence_votes, public.residence_replies to authenticated;
grant insert (community_id, kind, title, body) on public.residence_posts to authenticated;
grant insert (post_id) on public.residence_votes to authenticated;
grant delete on public.residence_votes to authenticated;
grant insert (post_id, body, parent_id) on public.residence_replies to authenticated;

create policy posts_read on public.residence_posts for select to authenticated
using (public.is_community_member(community_id));
create policy posts_create on public.residence_posts for insert to authenticated
with check (public.is_community_member(community_id) and author_id = auth.uid() and kind in ('suggestion','ask','notice'));

-- Parent post visibility enforces active residence membership on every operation.
create policy votes_read on public.residence_votes for select to authenticated
using (exists(select 1 from public.residence_posts p where p.id = post_id));
create policy votes_create on public.residence_votes for insert to authenticated
with check (user_id = auth.uid() and exists(select 1 from public.residence_posts p where p.id = post_id));
create policy votes_remove on public.residence_votes for delete to authenticated
using (user_id = auth.uid() and exists(select 1 from public.residence_posts p where p.id = post_id));
create policy replies_read on public.residence_replies for select to authenticated
using (exists(select 1 from public.residence_posts p where p.id = post_id));
create policy replies_create on public.residence_replies for insert to authenticated
with check (author_id = auth.uid() and exists(select 1 from public.residence_posts p where p.id = post_id));

create view public.residence_feed with (security_invoker = true) as
select p.id, p.community_id, p.kind, p.created_at, p.body, u.username,
       coalesce(c.title, r.destination, p.title) as title,
       p.cart_id, p.ride_id, c.total_estimated_amount, c.target_amount, c.store_name,
       r.pickup_point, r.available_seats, r.total_seats,
       case when p.kind = 'cart' then c.lock_at else r.departure_time end as deadline,
       coalesce(c.status::text, r.status::text) as status,
       (select count(*) from public.residence_votes v where v.post_id = p.id) as votes,
       exists(select 1 from public.residence_votes v where v.post_id = p.id and v.user_id = auth.uid()) as voted,
       (select count(*) from public.residence_replies x where x.post_id = p.id) as replies,
       greatest(p.created_at, (select max(x.created_at) from public.residence_replies x where x.post_id = p.id)) as active_at
from public.residence_posts p
join public.profiles u on u.id = p.author_id
left join public.group_carts c on c.id = p.cart_id
left join public.shared_rides r on r.id = p.ride_id;

revoke all on public.residence_feed from public, anon, authenticated;
grant select on public.residence_feed to authenticated;
commit;
