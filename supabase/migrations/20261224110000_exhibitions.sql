-- Exhibitions, and what a visit leads to.
--
--   * Rooms come in three sizes, carry an introduction, and can open and close on dates.
--     A room that has closed can stay walkable as a past exhibition; one that hasn't
--     opened yet shows visitors its name and date, never its pieces.
--   * A museum's old addresses keep leading to it, so printed QR codes never break.
--   * Artists choose to be listed on Now showing; nobody is listed unasked.
--   * Sold pieces keep their place, with a red dot. Prices have a currency.
--   * Visitors without an account can sign a guestbook (held until the artist lets the
--     entry in) and write to an artist on the Patron plan (an inbox in the Studio).
--     Both go through the server, which has already dropped the obvious robots; the
--     limits here hold whatever the server lets through.

-- ---------------------------------------------------------------------------
-- Rooms: size, introduction, dates
-- ---------------------------------------------------------------------------

create type public.room_size as enum ('cabinet', 'gallery', 'hall');

-- How many places a room's walls have. Keep in step with ROOM_SHAPES in lib/room.ts.
create function public.room_places(size public.room_size)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case size when 'cabinet' then 7 when 'gallery' then 13 else 23 end;
$$;

alter table public.rooms
  add column size public.room_size not null default 'hall',
  add column intro text check (intro is null or char_length(intro) between 1 and 1200),
  -- whole days, UTC: open from the first to the last, both included
  add column opens_on date,
  add column closes_on date,
  -- once closed: true keeps it walkable as a past exhibition
  add column keep_after boolean not null default true,
  add constraint rooms_dates_in_order check (opens_on is null or closes_on is null or closes_on >= opens_on);

-- Whether visitors may walk a room today: it has opened, and hasn't closed for good.
create function public.room_is_walkable(room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rooms r
    join public.museums m on m.id = r.museum_id
    where r.id = room
      and m.is_published and not m.is_hidden
      and (r.opens_on is null or r.opens_on <= (now() at time zone 'utc')::date)
      and (r.closes_on is null or r.keep_after or r.closes_on >= (now() at time zone 'utc')::date)
  );
$$;

-- A piece is public while it hangs in a room visitors can walk.
create or replace function public.artwork_is_public(artwork uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.artworks a
    join public.placements p on p.artwork_id = a.id
    where a.id = artwork and not a.is_hidden and public.room_is_walkable(p.room_id)
  );
$$;

drop policy "placements: read own or open" on public.placements;
create policy "placements: read own or open"
  on public.placements for select to anon, authenticated
  using (
    public.owns_museum(public.room_museum(room_id))
    or (public.room_is_walkable(room_id) and public.artwork_is_public(artwork_id))
  );

-- Saving the walls can change the room's size in the same step, so pieces and places always agree.
drop function public.save_room_layout(uuid, jsonb);
create function public.save_room_layout(p_room uuid, p_layout jsonb, p_size public.room_size default null)
returns setof public.placements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  kept jsonb;
  places integer;
begin
  if not public.owns_museum(public.room_museum(p_room)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_size is not null then
    update public.rooms set size = p_size where id = p_room and size <> p_size;
  end if;
  select public.room_places(r.size) into places from public.rooms r where r.id = p_room;
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_layout, '[]'::jsonb)) as item
    where (item ->> 'wall_slot')::integer not between 0 and places - 1
  ) then
    raise exception 'room_full' using errcode = 'P0001', hint = format('This room has %s places.', places);
  end if;

  select coalesce(jsonb_object_agg(p.artwork_id::text, p.note), '{}'::jsonb) into kept
  from public.placements p
  where p.room_id = p_room and p.note is not null;

  delete from public.placements where room_id = p_room;

  return query
    insert into public.placements (room_id, artwork_id, wall_slot, order_index, note)
    select
      p_room,
      (item ->> 'artwork_id')::uuid,
      (item ->> 'wall_slot')::integer,
      (item ->> 'wall_slot')::integer,
      case
        when item ? 'note' then nullif(btrim(item ->> 'note'), '')
        else kept ->> (item ->> 'artwork_id')
      end
    from jsonb_array_elements(coalesce(p_layout, '[]'::jsonb)) as item
    returning *;
end;
$$;
revoke execute on function public.save_room_layout(uuid, jsonb, public.room_size) from public, anon;
grant execute on function public.save_room_layout(uuid, jsonb, public.room_size) to authenticated;

-- ---------------------------------------------------------------------------
-- Followers hear about a room on the day it opens
-- ---------------------------------------------------------------------------

-- Notifications can be written ahead of time: nobody sees one before its moment.
drop policy "notifications: read own" on public.notifications;
create policy "notifications: read own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and created_at <= now());

create or replace function public.announce_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hung public.rooms;
begin
  update public.rooms set first_hung_at = now()
  where id = new.room_id and first_hung_at is null
  returning * into hung;
  if hung.id is null or hung.closes_on < (now() at time zone 'utc')::date then
    return null;
  end if;
  insert into public.notifications (user_id, type, actor_id, target_id, created_at)
  select f.follower_id, 'new_room', m.owner_id, hung.id,
         greatest(now(), coalesce(hung.opens_on::timestamp at time zone 'utc', now()))
  from public.museums m
  join public.follows f on f.artist_id = m.owner_id
  where m.id = hung.museum_id and m.is_published and not m.is_hidden;
  return null;
end;
$$;

-- Moving the opening moves what hasn't been read yet.
create function public.reschedule_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications
  set created_at = greatest(now(), coalesce(new.opens_on::timestamp at time zone 'utc', now()))
  where target_id = new.id and type = 'new_room' and read_at is null
    and (created_at > now() or new.opens_on > (now() at time zone 'utc')::date);
  return null;
end;
$$;
create trigger rooms_reschedule after update of opens_on on public.rooms
  for each row when (old.opens_on is distinct from new.opens_on) execute function public.reschedule_room();
revoke execute on function public.reschedule_room() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Museums: currency, units, listing, guests; old addresses
-- ---------------------------------------------------------------------------

alter table public.museums
  add column currency text not null default 'USD'
    check (currency in ('USD', 'EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'MAD', 'SEK', 'NOK', 'DKK', 'PLN', 'INR', 'BRL', 'MXN', 'ZAR')),
  add column units text not null default 'cm' check (units in ('cm', 'in')),
  add column is_listed boolean not null default false,
  add column guest_signatures boolean not null default true;
create index museums_listed_idx on public.museums (updated_at desc) where is_listed and is_published and not is_hidden;

-- Addresses a museum has had. They keep leading to it and stay its own.
create table public.museum_addresses (
  slug text primary key,
  museum_id uuid not null references public.museums (id) on delete cascade,
  left_at timestamptz not null default now()
);
create index museum_addresses_museum_idx on public.museum_addresses (museum_id);
alter table public.museum_addresses enable row level security;
revoke all on public.museum_addresses from anon, authenticated;

create function public.keep_old_address()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- someone else's old address isn't free: links and printed codes still point at them
  if exists (select 1 from public.museum_addresses a where a.slug = new.slug and a.museum_id <> new.id) then
    raise exception 'duplicate address' using errcode = '23505';
  end if;
  if tg_op = 'UPDATE' then
    delete from public.museum_addresses where slug = new.slug;
    -- an address nobody could have visited needn't be kept
    if old.is_published or old.visit_count > 0 then
      insert into public.museum_addresses (slug, museum_id) values (old.slug, new.id) on conflict (slug) do nothing;
    end if;
  end if;
  return new;
end;
$$;
create trigger museums_keep_old_address before update of slug on public.museums
  for each row when (old.slug is distinct from new.slug) execute function public.keep_old_address();
create trigger museums_check_address before insert on public.museums
  for each row execute function public.keep_old_address();
revoke execute on function public.keep_old_address() from public, anon, authenticated;

-- Where an old address leads now; null when it never led anywhere, or the museum is closed.
create function public.current_address(old_slug text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.slug
  from public.museum_addresses a
  join public.museums m on m.id = a.museum_id
  where a.slug = old_slug and ((m.is_published and not m.is_hidden) or m.owner_id = (select auth.uid()));
$$;
revoke execute on function public.current_address(text) from public;
grant execute on function public.current_address(text) to anon, authenticated;

create or replace function public.slug_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select candidate ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
    and not public.is_reserved_slug(candidate)
    and not exists (
      select 1 from public.museums where slug = candidate and owner_id <> (select auth.uid())
    )
    and not exists (
      select 1 from public.museum_addresses a join public.museums m on m.id = a.museum_id
      where a.slug = candidate and m.owner_id <> (select auth.uid())
    );
$$;

-- Now showing: open museums whose artists asked to be listed, with something on the walls.
create function public.now_showing(p_limit integer default 24, p_offset integer default 0)
returns table (
  slug text,
  name text,
  artist text,
  cover_url text,
  works integer,
  rooms integer,
  followers integer,
  exhibition text,
  closes_on date,
  hung_at timestamptz,
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with today as (select (now() at time zone 'utc')::date as day),
  on_show as (
    select r.*
    from public.rooms r, today
    where (r.opens_on is null or r.opens_on <= today.day) and (r.closes_on is null or r.closes_on >= today.day)
  ),
  hung as (
    select
      r.museum_id, r.id as room_id, r.name as room_name, r.order_index, r.closes_on, r.first_hung_at,
      p.wall_slot, a.id as artwork_id, coalesce(a.thumb_url, a.image_url) as cover
    from on_show r
    join public.placements p on p.room_id = r.id
    join public.artworks a on a.id = p.artwork_id and not a.is_hidden
  ),
  summed as (
    select
      h.museum_id,
      count(distinct h.artwork_id)::integer as works,
      count(distinct h.room_id)::integer as rooms,
      (array_agg(h.cover order by h.order_index, (h.wall_slot between 7 and 11) desc, h.wall_slot))[1] as cover_url,
      (array_agg(h.room_name order by h.first_hung_at desc nulls last))[1] as exhibition,
      min(h.closes_on) as closes_on,
      max(h.first_hung_at) as hung_at
    from hung h
    group by h.museum_id
  )
  select
    m.slug, m.name, coalesce(nullif(btrim(pr.display_name), ''), m.name), s.cover_url, s.works, s.rooms, m.follower_count,
    s.exhibition, s.closes_on, s.hung_at, (count(*) over ())::integer
  from public.museums m
  join summed s on s.museum_id = m.id
  join public.profiles pr on pr.id = m.owner_id
  where m.is_listed and m.is_published and not m.is_hidden
  order by s.hung_at desc nulls last, m.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;
revoke execute on function public.now_showing(integer, integer) from public;
grant execute on function public.now_showing(integer, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Sold
-- ---------------------------------------------------------------------------

alter table public.artworks add column sold_at timestamptz;

-- ---------------------------------------------------------------------------
-- What visitors without an account may do, and how often
-- ---------------------------------------------------------------------------

-- One line per thing a guest did, kept for a day. `who` is an HMAC made on the server from
-- the museum's visitor cookie or, separately, the network address: neither is stored.
create table public.guest_events (
  who text not null check (who ~ '^[0-9a-f]{64}$'),
  action text not null,
  created_at timestamptz not null default now()
);
create index guest_events_who_idx on public.guest_events (who, action, created_at desc);
create index guest_events_created_idx on public.guest_events (created_at);
alter table public.guest_events enable row level security;
revoke all on public.guest_events from anon, authenticated;

-- Notes that each of `p_who` did something, or raises 'rate_limit:<action>'.
create function public.count_guest(p_who text[], p_action text, p_allowed integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_action || w, 0)) from unnest(p_who) as w order by w;
  delete from public.guest_events where created_at < now() - interval '1 day';
  if exists (
    select 1 from unnest(p_who) as w
    where (select count(*) from public.guest_events g where g.who = w and g.action = p_action) >= p_allowed
  ) then
    raise exception 'rate_limit:%', p_action using errcode = 'P0001';
  end if;
  insert into public.guest_events (who, action) select w, p_action from unnest(p_who) as w;
end;
$$;
revoke execute on function public.count_guest(text[], text, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Guest signatures
-- ---------------------------------------------------------------------------

alter table public.guestbook_entries
  alter column user_id drop not null,
  add column guest_name text check (guest_name is null or (char_length(guest_name) between 1 and 60 and guest_name !~* '(https?://|www\.|<[a-z!/?])')),
  -- waiting for the artist to let it in (always hidden meanwhile)
  add column is_pending boolean not null default false,
  add constraint guestbook_has_author check ((user_id is null) <> (guest_name is null)),
  add constraint guestbook_pending_hidden check (is_hidden or not is_pending);

-- Showing an entry is letting it in; hiding one is an answer too.
create function public.settle_guestbook()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_hidden is distinct from new.is_hidden then
    new.is_pending := false;
  end if;
  return new;
end;
$$;
create trigger guestbook_settle before update on public.guestbook_entries
  for each row execute function public.settle_guestbook();

-- the hourly limits are per member; guests have their own
drop trigger guestbook_rate_limit on public.guestbook_entries;
create trigger guestbook_rate_limit before insert on public.guestbook_entries
  for each row when (new.user_id is not null) execute function public.limit_guestbook();

create or replace function public.notify_guestbook()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  select owner_id into owner from public.museums where id = new.museum_id;
  if owner is not null and owner is distinct from new.user_id then
    insert into public.notifications (user_id, type, actor_id, target_id)
    values (owner, 'new_guestbook', new.user_id, new.id);
  end if;
  return null;
end;
$$;

-- members sign as themselves, never under a made-up name
drop policy "guestbook: sign an open museum" on public.guestbook_entries;
create policy "guestbook: sign an open museum"
  on public.guestbook_entries for insert to authenticated
  with check (
    user_id = (select auth.uid()) and guest_name is null and not is_hidden and not is_pending
    and public.museum_is_public(museum_id)
  );
-- a guest can't come back to remove their words, so the artist can
create policy "guestbook: owner removes a guest's"
  on public.guestbook_entries for delete to authenticated
  using (user_id is null and public.owns_museum(museum_id));

-- Server only. Two a day per visitor and museum, fifty waiting per museum.
create function public.sign_as_guest(p_museum uuid, p_who text[], p_name text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.museums m
    where m.id = p_museum and m.is_published and not m.is_hidden and m.guest_signatures
  ) then
    raise exception 'guestbook:closed' using errcode = 'P0001';
  end if;
  if (select count(*) from public.guestbook_entries g where g.museum_id = p_museum and g.is_pending) >= 50 then
    raise exception 'guestbook:full' using errcode = 'P0001';
  end if;
  perform public.count_guest(p_who, 'guestbook', 2);
  insert into public.guestbook_entries (museum_id, user_id, guest_name, body, is_hidden, is_pending)
  values (p_museum, null, p_name, p_body, true, true);
end;
$$;
revoke execute on function public.sign_as_guest(uuid, text[], text, text) from public, anon, authenticated;
grant execute on function public.sign_as_guest(uuid, text[], text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Enquiries (Patron): visitors write to the artist from a piece or the last wall
-- ---------------------------------------------------------------------------

alter type public.notification_type add value if not exists 'new_enquiry';

create type public.enquiry_status as enum ('new', 'read', 'answered', 'archived');

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums (id) on delete cascade,
  -- the piece it's about, if any; its title is kept for when the piece goes
  artwork_id uuid references public.artworks (id) on delete set null,
  artwork_title text check (char_length(artwork_title) <= 200),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  message text not null check (char_length(message) between 1 and 2000),
  status public.enquiry_status not null default 'new',
  created_at timestamptz not null default now()
);
create index enquiries_museum_created_idx on public.enquiries (museum_id, created_at desc);
create index enquiries_new_idx on public.enquiries (museum_id) where status = 'new';

alter table public.enquiries enable row level security;
revoke all on public.enquiries from anon, authenticated;
grant select, delete on public.enquiries to authenticated;
grant update (status) on public.enquiries to authenticated;
create policy "enquiries: owner reads" on public.enquiries for select to authenticated using (public.owns_museum(museum_id));
create policy "enquiries: owner files" on public.enquiries for update to authenticated
  using (public.owns_museum(museum_id)) with check (public.owns_museum(museum_id));
create policy "enquiries: owner deletes" on public.enquiries for delete to authenticated using (public.owns_museum(museum_id));

create trigger enquiries_forget_notifications after delete on public.enquiries
  for each row execute function public.forget_notifications();

-- Server only. Five a day per visitor, a hundred a day per museum.
create function public.send_enquiry(
  p_museum uuid, p_artwork uuid, p_user uuid, p_who text[], p_name text, p_email text, p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  title text;
  made uuid;
begin
  select m.owner_id into owner
  from public.museums m join public.profiles p on p.id = m.owner_id
  where m.id = p_museum and m.is_published and not m.is_hidden and p.plan = 'patron';
  if owner is null then
    raise exception 'enquiry:closed' using errcode = 'P0001';
  end if;
  if p_artwork is not null then
    select coalesce(nullif(btrim(a.title), ''), 'Untitled') into title
    from public.artworks a where a.id = p_artwork and a.owner_id = owner and public.artwork_is_public(a.id);
    if title is null then
      raise exception 'enquiry:closed' using errcode = 'P0001';
    end if;
  end if;
  if (select count(*) from public.enquiries e where e.museum_id = p_museum and e.created_at > now() - interval '1 day') >= 100 then
    raise exception 'rate_limit:enquiry' using errcode = 'P0001';
  end if;
  perform public.count_guest(p_who, 'enquiry', 5);
  insert into public.enquiries (museum_id, artwork_id, artwork_title, user_id, name, email, message)
  values (p_museum, p_artwork, title, p_user, p_name, p_email, p_message)
  returning id into made;
  insert into public.notifications (user_id, type, actor_id, target_id)
  values (owner, 'new_enquiry', p_user, made);
end;
$$;
revoke execute on function public.send_enquiry(uuid, uuid, uuid, text[], text, text, text) from public, anon, authenticated;
grant execute on function public.send_enquiry(uuid, uuid, uuid, text[], text, text, text) to service_role;
