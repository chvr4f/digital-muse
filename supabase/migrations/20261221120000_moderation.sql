-- Studio stats and moderation basics.
--
--   * Admins can hide a reported piece, museum or guestbook entry (is_hidden). A
--     hidden piece or museum is gone for everyone else: the visibility checks below
--     leave it out, so every policy built on them (rooms, placements, admires,
--     guestbooks, follows, member cards, reports) follows. Its owner still sees it.
--   * Members can't set or clear is_hidden; moderate() is the only way, and it
--     checks for an admin itself.
--   * A report keeps what became of it (hidden or dismissed), who decided, and when.
--   * studio_week_stats() reads an artist's last seven days in one call, through
--     the artist's own row level security.

-- ---------------------------------------------------------------------------
-- Hidden by moderators
-- ---------------------------------------------------------------------------

alter table public.artworks add column is_hidden boolean not null default false;
alter table public.museums add column is_hidden boolean not null default false;

-- A member's own insert starts visible and their updates leave the flag alone.
-- moderate() runs as the table owner, so it passes.
create function public.protect_hidden()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_hidden := false;
    else
      new.is_hidden := old.is_hidden;
    end if;
  end if;
  return new;
end;
$$;

create trigger artworks_protect_hidden before insert or update on public.artworks
  for each row execute function public.protect_hidden();
create trigger museums_protect_hidden before insert or update on public.museums
  for each row execute function public.protect_hidden();

-- Being hidden isn't an edit: updated_at keeps the owner's last change.
drop trigger artworks_updated_at on public.artworks;
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at('admire_count', 'is_hidden');
drop trigger museums_updated_at on public.museums;
create trigger museums_updated_at before update on public.museums
  for each row execute function public.set_updated_at('follower_count', 'visit_count', 'is_hidden');

-- What visitors may see: open and not hidden.
create or replace function public.museum_is_public(museum uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.museums where id = museum and is_published and not is_hidden);
$$;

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
    join public.rooms r on r.id = p.room_id
    join public.museums m on m.id = r.museum_id
    where a.id = artwork and not a.is_hidden and m.is_published and not m.is_hidden
  );
$$;

create or replace function public.profile_is_public(profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.museums where owner_id = profile and is_published and not is_hidden);
$$;

drop policy "museums: read own or published" on public.museums;
create policy "museums: read own or open"
  on public.museums for select to anon, authenticated
  using (owner_id = (select auth.uid()) or (is_published and not is_hidden));

-- A hidden piece's place on the wall goes with it.
drop policy "placements: read own or published" on public.placements;
create policy "placements: read own or open"
  on public.placements for select to anon, authenticated
  using (
    public.owns_museum(public.room_museum(room_id))
    or public.artwork_is_public(artwork_id)
  );

-- A hidden museum doesn't announce new rooms either.
create or replace function public.announce_room()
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
  where m.id = hung_museum and m.is_published and not m.is_hidden;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reports: what became of them
-- ---------------------------------------------------------------------------

create type public.report_resolution as enum ('hidden', 'dismissed');

alter table public.reports
  add column resolution public.report_resolution,
  add column resolved_by uuid references public.profiles (id) on delete set null,
  add column resolved_at timestamptz;

update public.reports set resolution = 'dismissed', resolved_at = created_at where status = 'resolved';

alter table public.reports
  add constraint reports_resolution_fits check ((status = 'open') = (resolution is null and resolved_at is null));

create index reports_target_idx on public.reports (target_type, target_id, status);
create index reports_resolved_idx on public.reports (resolved_at desc) where status = 'resolved';

-- Reports change only through moderate().
drop policy "reports: admins resolve" on public.reports;
revoke update on public.reports from authenticated;

-- ---------------------------------------------------------------------------
-- Moderation (admins only; each function checks)
-- ---------------------------------------------------------------------------

-- 'hide': hide the thing and resolve its open reports as hidden.
-- 'dismiss': resolve its open reports as dismissed; the thing stays as it is.
-- 'restore': show a hidden thing again (its reports stay resolved).
-- Returns how many reports it resolved.
create function public.moderate(p_target public.report_target, p_target_id uuid, p_action text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  resolved integer := 0;
begin
  if not public.is_admin() then
    raise exception 'moderation:forbidden' using errcode = '42501';
  end if;
  if p_action not in ('hide', 'dismiss', 'restore') then
    raise exception 'moderation:action' using errcode = '22023';
  end if;

  if p_action in ('hide', 'restore') then
    case p_target
      when 'artwork' then
        update public.artworks set is_hidden = (p_action = 'hide') where id = p_target_id;
      when 'museum' then
        update public.museums set is_hidden = (p_action = 'hide') where id = p_target_id;
      when 'guestbook' then
        update public.guestbook_entries set is_hidden = (p_action = 'hide') where id = p_target_id;
    end case;
    -- a thing that's gone can still have its reports dismissed, not hidden
    if not found then
      raise exception 'moderation:not_found' using errcode = 'P0002';
    end if;
  end if;

  if p_action <> 'restore' then
    update public.reports
    set status = 'resolved',
        resolution = (case when p_action = 'hide' then 'hidden' else 'dismissed' end)::public.report_resolution,
        resolved_by = (select auth.uid()),
        resolved_at = now()
    where target_type = p_target and target_id = p_target_id and status = 'open';
    get diagnostics resolved = row_count;
  end if;
  return resolved;
end;
$$;

-- The moderation queue: one row per reported thing, newest worries first, with
-- what an admin needs to judge it (hidden and deleted things included).
create function public.report_queue(p_status public.report_status, p_limit integer default 50)
returns table (
  target_type public.report_target,
  target_id uuid,
  reports integer,
  reasons text[],
  first_at timestamptz,
  last_at timestamptz,
  resolution public.report_resolution,
  resolved_at timestamptz,
  exists_still boolean,
  is_hidden boolean,
  title text,
  excerpt text,
  image_url text,
  author_name text,
  museum_name text,
  museum_slug text,
  owner_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'moderation:forbidden' using errcode = '42501';
  end if;
  return query
  with grouped as (
    select
      r.target_type,
      r.target_id,
      count(*)::integer as reports,
      (array_agg(r.reason order by r.created_at desc))[1:10] as reasons,
      min(r.created_at) as first_at,
      max(r.created_at) as last_at,
      (array_agg(r.resolution order by r.resolved_at desc nulls last))[1] as resolution,
      max(r.resolved_at) as resolved_at
    from public.reports r
    where r.status = p_status
    group by r.target_type, r.target_id
  )
  select
    g.target_type,
    g.target_id,
    g.reports,
    g.reasons,
    g.first_at,
    g.last_at,
    g.resolution,
    g.resolved_at,
    coalesce(a.id, e.id, mm.id) is not null,
    coalesce(a.is_hidden, e.is_hidden, mm.is_hidden, false),
    case g.target_type
      when 'artwork' then coalesce(nullif(a.title, ''), 'Untitled')
      when 'museum' then mm.name
      else 'Guestbook entry'
    end,
    case when g.target_type = 'guestbook' then left(e.body, 400) end,
    a.thumb_url,
    author.display_name,
    m.name,
    m.slug,
    owner.display_name
  from grouped g
  left join public.artworks a on g.target_type = 'artwork' and a.id = g.target_id
  left join public.guestbook_entries e on g.target_type = 'guestbook' and e.id = g.target_id
  left join public.museums mm on g.target_type = 'museum' and mm.id = g.target_id
  left join public.museums m on m.id = coalesce(mm.id, e.museum_id, (select x.id from public.museums x where x.owner_id = a.owner_id limit 1))
  left join public.profiles owner on owner.id = m.owner_id
  left join public.profiles author on author.id = e.user_id
  order by
    case when p_status = 'open' then g.reports end desc nulls last,
    case when p_status = 'open' then g.last_at else g.resolved_at end desc
  limit least(greatest(p_limit, 1), 200);
end;
$$;

revoke execute on function public.moderate(public.report_target, uuid, text) from public, anon;
grant execute on function public.moderate(public.report_target, uuid, text) to authenticated;
revoke execute on function public.report_queue(public.report_status, integer) from public, anon;
grant execute on function public.report_queue(public.report_status, integer) to authenticated;
revoke execute on function public.protect_hidden() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Studio: the artist's week
-- ---------------------------------------------------------------------------

-- The last seven days (UTC, today included) for the signed-in artist's museum:
-- unique visitors, admires of their work and new followers, per day and in all.
-- A visitor who came on several days counts once in the week's total. Runs as the
-- caller, so row level security keeps it to their own museum and work.
create function public.studio_week_stats()
returns jsonb
language sql
stable
set search_path = ''
as $$
  with
    me as (select (select auth.uid()) as uid),
    span as (
      select (now() at time zone 'utc')::date - 6 as first_day,
             ((now() at time zone 'utc')::date - 6)::timestamp at time zone 'utc' as since
    ),
    days as (
      select generate_series((select first_day from span), (select first_day from span) + 6, interval '1 day')::date as day
    ),
    visits as (
      select v.visit_day as day, v.visitor_hash
      from public.museum_visits v
      join public.museums m on m.id = v.museum_id
      where m.owner_id = (select uid from me) and v.visit_day >= (select first_day from span)
    ),
    admired as (
      select (ad.created_at at time zone 'utc')::date as day
      from public.admires ad
      join public.artworks w on w.id = ad.artwork_id
      where w.owner_id = (select uid from me) and ad.user_id <> w.owner_id and ad.created_at >= (select since from span)
    ),
    followed as (
      select (f.created_at at time zone 'utc')::date as day
      from public.follows f
      where f.artist_id = (select uid from me) and f.created_at >= (select since from span)
    )
  select jsonb_build_object(
    'days', (
      select jsonb_agg(
        jsonb_build_object(
          'day', d.day,
          'visitors', (select count(distinct visitor_hash) from visits where visits.day = d.day),
          'admires', (select count(*) from admired where admired.day = d.day),
          'followers', (select count(*) from followed where followed.day = d.day)
        )
        order by d.day
      )
      from days d
    ),
    'visitors', (select count(distinct visitor_hash) from visits),
    'admires', (select count(*) from admired),
    'followers', (select count(*) from followed)
  );
$$;

revoke execute on function public.studio_week_stats() from public, anon;
grant execute on function public.studio_week_stats() to authenticated;
