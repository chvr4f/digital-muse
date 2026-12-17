-- Follows and notifications (social phase 4).
--  * Notifications are written by triggers only; members read their own and may only
--    mark them read.
--  * The artist hears about new followers, guestbook signatures and admires. Admires
--    collapse into one row per piece per day ("12 people admired Forest City today").
--  * Followers hear when a room in an open museum gets its first piece, once per room:
--    rooms.first_hung_at remembers it (the room editor replaces every placement on
--    each save, so "the first placement" alone would announce the room again).
--  * Follows get an hourly limit, like admires and the guestbook.

-- ---------------------------------------------------------------------------
-- The table
-- ---------------------------------------------------------------------------

create type public.notification_type as enum ('new_follower', 'new_admire', 'new_guestbook', 'new_room');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  -- who it's for
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  -- who did it (for a day's admires, the latest admirer)
  actor_id uuid references public.profiles (id) on delete set null,
  -- the piece (new_admire), the entry (new_guestbook) or the room (new_room); none for new_follower
  target_id uuid,
  -- how many it stands for (a day's admires of one piece), and that day (UTC)
  count integer not null default 1 check (count >= 1),
  bucket date,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_target_idx on public.notifications (target_id) where target_id is not null;
-- one row per piece per day for admires
create unique index notifications_admire_day on public.notifications (user_id, target_id, bucket)
  where type = 'new_admire';

-- ---------------------------------------------------------------------------
-- Rooms remember when they first had a piece on a wall
-- ---------------------------------------------------------------------------

alter table public.rooms add column first_hung_at timestamptz;
-- rooms already hung count as announced, so emptying and refilling one stays quiet
update public.rooms r set first_hung_at = now()
where exists (select 1 from public.placements p where p.room_id = r.id);

-- members don't set it; the trigger below does (it runs as the table owner, so it passes)
create function public.protect_room_first_hung()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.first_hung_at := null;
    else
      new.first_hung_at := old.first_hung_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger rooms_protect_first_hung before insert or update on public.rooms
  for each row execute function public.protect_room_first_hung();

-- marking a room as hung isn't an edit of the room
drop trigger rooms_updated_at on public.rooms;
create trigger rooms_updated_at before update on public.rooms
  for each row execute function public.set_updated_at('first_hung_at');

-- ---------------------------------------------------------------------------
-- What writes notifications
-- ---------------------------------------------------------------------------

-- A new follower. Unfollowing takes back the note if it hasn't been read; following
-- again within a day of a note already read doesn't send another.
create function public.notify_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.notifications
      where user_id = new.artist_id and type = 'new_follower' and actor_id = new.follower_id
        and created_at > now() - interval '1 day'
    ) then
      insert into public.notifications (user_id, type, actor_id)
      values (new.artist_id, 'new_follower', new.follower_id);
    end if;
  else
    delete from public.notifications
    where user_id = old.artist_id and type = 'new_follower' and actor_id = old.follower_id and read_at is null;
  end if;
  return null;
end;
$$;

create trigger follows_notify after insert or delete on public.follows
  for each row execute function public.notify_follow();

-- A guestbook signature, for the museum's owner.
create function public.notify_guestbook()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select owner_id into owner from public.museums where id = new.museum_id;
  if owner is not null and owner <> new.user_id then
    insert into public.notifications (user_id, type, actor_id, target_id)
    values (owner, 'new_guestbook', new.user_id, new.id);
  end if;
  return null;
end;
$$;

create trigger guestbook_notify after insert on public.guestbook_entries
  for each row execute function public.notify_guestbook();

-- Admires, one row per piece per day: a new admire adds one, names the latest admirer,
-- moves the row to the top and makes it unread again; taking one back takes it off
-- that day's row (and the row goes when none are left).
create function public.notify_admire()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  day date;
begin
  if tg_op = 'INSERT' then
    select owner_id into owner from public.artworks where id = new.artwork_id;
    if owner is null or owner = new.user_id then
      return null;
    end if;
    day := (new.created_at at time zone 'utc')::date;
    insert into public.notifications as n (user_id, type, actor_id, target_id, bucket, created_at)
    values (owner, 'new_admire', new.user_id, new.artwork_id, day, new.created_at)
    on conflict (user_id, target_id, bucket) where type = 'new_admire'
    do update set count = n.count + 1, actor_id = excluded.actor_id, created_at = excluded.created_at, read_at = null;
  else
    select owner_id into owner from public.artworks where id = old.artwork_id;
    if owner is null then
      return null;
    end if;
    day := (old.created_at at time zone 'utc')::date;
    update public.notifications n
    set count = n.count - 1,
        -- the latest admirer that day who still admires it
        actor_id = (
          select a.user_id from public.admires a
          where a.artwork_id = old.artwork_id and (a.created_at at time zone 'utc')::date = day
          order by a.created_at desc
          limit 1
        )
    where n.user_id = owner and n.type = 'new_admire' and n.target_id = old.artwork_id and n.bucket = day
      and n.count > 1;
    if not found then
      delete from public.notifications
      where user_id = owner and type = 'new_admire' and target_id = old.artwork_id and bucket = day;
    end if;
  end if;
  return null;
end;
$$;

create trigger admires_notify after insert or delete on public.admires
  for each row execute function public.notify_admire();

-- A room's first piece ever: followers hear about it if the museum is open. A room
-- hung while the museum was closed is never announced later.
create function public.announce_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hung_room uuid;
  hung_museum uuid;
begin
  update public.rooms set first_hung_at = now()
  where id = new.room_id and first_hung_at is null
  returning id, museum_id into hung_room, hung_museum;
  if hung_room is null then
    return null;
  end if;
  insert into public.notifications (user_id, type, actor_id, target_id)
  select f.follower_id, 'new_room', m.owner_id, hung_room
  from public.museums m
  join public.follows f on f.artist_id = m.owner_id
  where m.id = hung_museum and m.is_published;
  return null;
end;
$$;

create trigger placements_announce_room after insert on public.placements
  for each row execute function public.announce_room();

-- When a piece, a room or a guestbook entry goes, so do the notifications about it.
create function public.forget_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications where target_id = old.id;
  return null;
end;
$$;

create trigger artworks_forget_notifications after delete on public.artworks
  for each row execute function public.forget_notifications();
create trigger rooms_forget_notifications after delete on public.rooms
  for each row execute function public.forget_notifications();
create trigger guestbook_forget_notifications after delete on public.guestbook_entries
  for each row execute function public.forget_notifications();

-- ---------------------------------------------------------------------------
-- Follows: up to 30 an hour (unfollowing and following again counts again)
-- ---------------------------------------------------------------------------

create function public.limit_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = new.follower_id for update;
  if (
    select count(*) from public.rate_limit_events
    where user_id = new.follower_id and action = 'follow' and created_at > now() - interval '1 hour'
  ) >= 30 then
    raise exception 'rate_limit:follows' using errcode = 'P0001', hint = 'Up to 30 follows an hour.';
  end if;
  delete from public.rate_limit_events where user_id = new.follower_id and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action, scope) values (new.follower_id, 'follow', new.artist_id);
  return new;
end;
$$;

create trigger follows_rate_limit before insert on public.follows
  for each row execute function public.limit_follows();

-- ---------------------------------------------------------------------------
-- member_cards: also the people in your own notifications (a follower who left, an
-- admirer who took it back) — they did something that reached you.
-- ---------------------------------------------------------------------------

create or replace function public.member_cards(ids uuid[])
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where p.id = any (ids[1:100])
    and (
      p.id = (select auth.uid())
      or public.profile_is_public(p.id)
      or exists (
        select 1 from public.guestbook_entries g
        where g.user_id = p.id and not g.is_hidden and public.museum_is_public(g.museum_id)
      )
      -- authors of any entry in a guestbook you own, hidden ones too
      or exists (
        select 1 from public.guestbook_entries g
        where g.user_id = p.id and public.owns_museum(g.museum_id)
      )
      or exists (select 1 from public.follows f where f.follower_id = p.id and f.artist_id = (select auth.uid()))
      or exists (
        select 1 from public.admires a join public.artworks w on w.id = a.artwork_id
        where a.user_id = p.id and w.owner_id = (select auth.uid())
      )
      or exists (
        select 1 from public.notifications n
        where n.user_id = (select auth.uid()) and n.actor_id = p.id
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- Privileges and row level security
-- ---------------------------------------------------------------------------

revoke all on public.notifications from anon;
revoke insert, update, delete on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

alter table public.notifications enable row level security;

create policy "notifications: read own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: mark own read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke execute on function public.member_cards(uuid[]) from public;
grant execute on function public.member_cards(uuid[]) to anon, authenticated;
revoke execute on function public.protect_room_first_hung() from public, anon, authenticated;
revoke execute on function public.notify_follow() from public, anon, authenticated;
revoke execute on function public.notify_guestbook() from public, anon, authenticated;
revoke execute on function public.notify_admire() from public, anon, authenticated;
revoke execute on function public.announce_room() from public, anon, authenticated;
revoke execute on function public.forget_notifications() from public, anon, authenticated;
revoke execute on function public.limit_follows() from public, anon, authenticated;
