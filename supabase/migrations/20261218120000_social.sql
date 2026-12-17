-- The social layer: visitor accounts ("collectors"), admires, guestbooks, follows,
-- visits and reports. Built to feed a later Discover hall, weekly trending, open
-- calls and leaderboards: every event keeps its time, and the indexes below let
-- "this week" questions read a narrow slice instead of whole tables.
--
-- Access model:
--   * collectors and artists are both members; creating a museum makes you an artist;
--   * counters (admires, followers, visits) are written only by triggers here;
--   * rate limits are enforced here too, so calling the API directly gets no further
--     than the app does (the app checks first, to explain);
--   * a member's name and avatar are shown only where they've done something public
--     (member_cards); bios and contact details stay with artists' published museums.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.member_role as enum ('artist', 'collector');
create type public.report_target as enum ('artwork', 'guestbook', 'museum');
create type public.report_status as enum ('open', 'resolved');

-- ---------------------------------------------------------------------------
-- Profiles: role and admin flag (neither is writable by members)
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column role public.member_role not null default 'collector',
  add column is_admin boolean not null default false;

update public.profiles p
set role = 'artist'
where exists (select 1 from public.museums m where m.owner_id = p.id);

-- Opening a museum makes its owner an artist.
create function public.make_artist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set role = 'artist' where id = new.owner_id and role <> 'artist';
  return null;
end;
$$;

create trigger museums_make_artist after insert on public.museums
  for each row execute function public.make_artist();

-- ---------------------------------------------------------------------------
-- Counters, kept by triggers
-- ---------------------------------------------------------------------------

alter table public.artworks
  add column admire_count integer not null default 0 check (admire_count >= 0);
alter table public.museums
  add column follower_count integer not null default 0 check (follower_count >= 0),
  add column visit_count integer not null default 0 check (visit_count >= 0);

create index artworks_admired_idx on public.artworks (admire_count desc);
create index museums_followed_idx on public.museums (follower_count desc);

-- Members can write their artworks and museum, but not the counters on them: a
-- member's own insert starts them at zero (followers carried over if the museum is
-- new again) and their updates leave them alone. The counter triggers below run as
-- the table owner, so they pass.
create function public.protect_artwork_counters()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.admire_count := 0;
    else
      new.admire_count := old.admire_count;
    end if;
  end if;
  return new;
end;
$$;

create function public.protect_museum_counters()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      -- the owner can read their own followers, so this counts all of them
      new.follower_count := (select count(*) from public.follows where artist_id = new.owner_id);
      new.visit_count := 0;
    else
      new.follower_count := old.follower_count;
      new.visit_count := old.visit_count;
    end if;
  end if;
  return new;
end;
$$;

create trigger artworks_protect_counters before insert or update on public.artworks
  for each row execute function public.protect_artwork_counters();
create trigger museums_protect_counters before insert or update on public.museums
  for each row execute function public.protect_museum_counters();

-- A counter moving isn't an edit: updated_at changes only when something else does.
-- Trigger arguments name the columns to ignore.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and tg_nargs > 0
     and (to_jsonb(new) - tg_argv - 'updated_at') = (to_jsonb(old) - tg_argv - 'updated_at') then
    return new;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger artworks_updated_at on public.artworks;
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at('admire_count');
drop trigger museums_updated_at on public.museums;
create trigger museums_updated_at before update on public.museums
  for each row execute function public.set_updated_at('follower_count', 'visit_count');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One admire per member per piece.
create table public.admires (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);
-- a piece's admirers over time (trending, the artist's week), and everything admired lately
create index admires_artwork_created_idx on public.admires (artwork_id, created_at desc);
create index admires_created_idx on public.admires (created_at desc);
-- what a member admired, newest first (/me)
create index admires_user_created_idx on public.admires (user_id, created_at desc);

-- Plain text only: the app strips links and markup; this refuses whatever gets past it.
create table public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null
    check (char_length(body) between 1 and 500 and body !~* '(https?://|www\.|<[a-z!/?])'),
  created_at timestamptz not null default now(),
  is_hidden boolean not null default false
);
create index guestbook_museum_created_idx on public.guestbook_entries (museum_id, created_at desc);
create index guestbook_user_created_idx on public.guestbook_entries (user_id, created_at desc);

-- Members follow artists (the profile behind a published museum).
create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  artist_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, artist_id),
  constraint follows_not_self check (follower_id <> artist_id)
);
create index follows_artist_created_idx on public.follows (artist_id, created_at desc);

-- One row per visitor per museum per day. visitor_hash is an HMAC of the museum and
-- the member's id or an anonymous cookie id, made on the server: no IPs, and the
-- same visitor can't be followed from one museum to the next.
create table public.museum_visits (
  id bigint generated always as identity primary key,
  museum_id uuid not null references public.museums (id) on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  visited_at timestamptz not null default now(),
  visit_day date not null default (now() at time zone 'utc')::date,
  constraint museum_visits_once_a_day unique (museum_id, visitor_hash, visit_day)
);
create index museum_visits_museum_day_idx on public.museum_visits (museum_id, visit_day);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now(),
  status public.report_status not null default 'open'
);
create index reports_status_created_idx on public.reports (status, created_at desc);
-- one open report per member per thing
create unique index reports_open_once on public.reports (reporter_id, target_type, target_id) where status = 'open';

-- What rate limits count. Not readable by members; pruned as it's written.
create table public.rate_limit_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  scope uuid,
  created_at timestamptz not null default now()
);
create index rate_limit_events_user_idx on public.rate_limit_events (user_id, action, created_at desc);

-- ---------------------------------------------------------------------------
-- Counter triggers
-- ---------------------------------------------------------------------------

create function public.count_admires()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.artworks set admire_count = admire_count + 1 where id = new.artwork_id;
  else
    update public.artworks set admire_count = greatest(admire_count - 1, 0) where id = old.artwork_id;
  end if;
  return null;
end;
$$;

create trigger admires_count after insert or delete on public.admires
  for each row execute function public.count_admires();

create function public.count_follows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.museums set follower_count = follower_count + 1 where owner_id = new.artist_id;
  else
    update public.museums set follower_count = greatest(follower_count - 1, 0) where owner_id = old.artist_id;
  end if;
  return null;
end;
$$;

create trigger follows_count after insert or delete on public.follows
  for each row execute function public.count_follows();

create function public.count_visits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.museums set visit_count = visit_count + 1 where id = new.museum_id;
  return null;
end;
$$;

-- after insert only: a repeat visit the same day is skipped by "on conflict do nothing" and never counts
create trigger museum_visits_count after insert on public.museum_visits
  for each row execute function public.count_visits();

-- ---------------------------------------------------------------------------
-- Rate limits (raise 'rate_limit:<what>'; the app turns these into sentences)
-- ---------------------------------------------------------------------------

create function public.limit_admires()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- one member's admires are counted one at a time
  perform 1 from public.profiles where id = new.user_id for update;
  if (
    select count(*) from public.rate_limit_events
    where user_id = new.user_id and action = 'admire' and created_at > now() - interval '1 hour'
  ) >= 60 then
    raise exception 'rate_limit:admires' using errcode = 'P0001', hint = 'Up to 60 admires an hour.';
  end if;
  delete from public.rate_limit_events where user_id = new.user_id and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action, scope) values (new.user_id, 'admire', new.artwork_id);
  return new;
end;
$$;

create trigger admires_rate_limit before insert on public.admires
  for each row execute function public.limit_admires();

create function public.limit_guestbook()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.profiles where id = new.user_id for update;
  if exists (
    select 1 from public.rate_limit_events
    where user_id = new.user_id and action = 'guestbook' and scope = new.museum_id
      and created_at > now() - interval '10 minutes'
  ) then
    raise exception 'rate_limit:guestbook_museum' using errcode = 'P0001',
      hint = 'One entry per museum every 10 minutes.';
  end if;
  if (
    select count(*) from public.rate_limit_events
    where user_id = new.user_id and action = 'guestbook' and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limit:guestbook' using errcode = 'P0001', hint = 'Up to 5 guestbook entries an hour.';
  end if;
  delete from public.rate_limit_events where user_id = new.user_id and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action, scope) values (new.user_id, 'guestbook', new.museum_id);
  return new;
end;
$$;

create trigger guestbook_rate_limit before insert on public.guestbook_entries
  for each row execute function public.limit_guestbook();

-- ---------------------------------------------------------------------------
-- Helpers for policies and pages
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select is_admin from public.profiles where id = (select auth.uid())), false);
$$;

create function public.owns_artwork(artwork uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.artworks where id = artwork and owner_id = (select auth.uid()));
$$;

-- Names and avatars, only for members who've done something others can see: an artist
-- with a published museum, a visible guestbook entry, or (for the artist asking) a
-- follow or an admire of their own work. Up to 100 at a time.
create function public.member_cards(ids uuid[])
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
      or exists (select 1 from public.follows f where f.follower_id = p.id and f.artist_id = (select auth.uid()))
      or exists (
        select 1 from public.admires a join public.artworks w on w.id = a.artwork_id
        where a.user_id = p.id and w.owner_id = (select auth.uid())
      )
    );
$$;

-- Records a visit; the server calls this with the secret key (members and visitors can't).
create function public.record_visit(p_museum uuid, p_visitor text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.museum_visits (museum_id, visitor_hash)
  select p_museum, p_visitor
  where exists (select 1 from public.museums where id = p_museum and is_published)
  on conflict on constraint museum_visits_once_a_day do nothing;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on public.admires, public.guestbook_entries, public.follows, public.museum_visits,
  public.reports, public.rate_limit_events from anon;
grant select on public.guestbook_entries to anon;

-- admires and follows: add and remove, never edit
revoke update on public.admires, public.follows from authenticated;
-- guestbook: write an entry; the museum's owner may only hide or show it
revoke update on public.guestbook_entries from authenticated;
grant update (is_hidden) on public.guestbook_entries to authenticated;
-- visits arrive through record_visit only; owners read theirs
revoke insert, update, delete on public.museum_visits from authenticated;
-- reports: file one; admins may only change its status
revoke update, delete on public.reports from authenticated;
grant update (status) on public.reports to authenticated;
-- the rate limit log is for the triggers alone
revoke all on public.rate_limit_events from authenticated;

revoke execute on function public.record_visit(uuid, text) from public, anon, authenticated;
grant execute on function public.record_visit(uuid, text) to service_role;
revoke execute on function public.member_cards(uuid[]) from public;
grant execute on function public.member_cards(uuid[]) to anon, authenticated;
revoke execute on function public.make_artist() from public, anon, authenticated;
revoke execute on function public.count_admires() from public, anon, authenticated;
revoke execute on function public.count_follows() from public, anon, authenticated;
revoke execute on function public.count_visits() from public, anon, authenticated;
revoke execute on function public.limit_admires() from public, anon, authenticated;
revoke execute on function public.limit_guestbook() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.admires enable row level security;
alter table public.guestbook_entries enable row level security;
alter table public.follows enable row level security;
alter table public.museum_visits enable row level security;
alter table public.reports enable row level security;
alter table public.rate_limit_events enable row level security;

-- admires: your own, and the ones on your work; only pieces on public walls, never your own
create policy "admires: read own or on own work"
  on public.admires for select to authenticated
  using (user_id = (select auth.uid()) or public.owns_artwork(artwork_id));
create policy "admires: admire public work of others"
  on public.admires for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.artwork_is_public(artwork_id)
    and not public.owns_artwork(artwork_id)
  );
create policy "admires: take back own"
  on public.admires for delete to authenticated
  using (user_id = (select auth.uid()));

-- guestbook: visible entries of open museums for everyone; owners see all of theirs; authors see their own
create policy "guestbook: read visible, own, or in own museum"
  on public.guestbook_entries for select to anon, authenticated
  using (
    (not is_hidden and public.museum_is_public(museum_id))
    or user_id = (select auth.uid())
    or public.owns_museum(museum_id)
  );
create policy "guestbook: sign an open museum"
  on public.guestbook_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and not is_hidden and public.museum_is_public(museum_id));
create policy "guestbook: owner hides or shows"
  on public.guestbook_entries for update to authenticated
  using (public.owns_museum(museum_id))
  with check (public.owns_museum(museum_id));
create policy "guestbook: author removes own"
  on public.guestbook_entries for delete to authenticated
  using (user_id = (select auth.uid()));

-- follows: the follower and the artist see them; only artists with an open museum can be followed
create policy "follows: read own or of me"
  on public.follows for select to authenticated
  using (follower_id = (select auth.uid()) or artist_id = (select auth.uid()));
create policy "follows: follow an open museum"
  on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and public.profile_is_public(artist_id));
create policy "follows: unfollow"
  on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- visits: owners read their museum's
create policy "visits: owner reads"
  on public.museum_visits for select to authenticated
  using (public.owns_museum(museum_id));

-- reports: file your own; you and admins read them; admins resolve
create policy "reports: file own"
  on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open');
create policy "reports: read own or as admin"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());
create policy "reports: admins resolve"
  on public.reports for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- rate_limit_events: no policies (triggers only)
