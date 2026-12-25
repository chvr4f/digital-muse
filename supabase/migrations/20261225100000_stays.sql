-- How long visitors stay, for the Visitors page in the Studio (Curator and up).
--
--   * A visit (one visitor, one museum, one day) also remembers how long it lasted, the
--     last room it was seen in, and whether it reached the last wall.
--   * museum_stays adds how long that visit spent in each room and in front of each piece.
--   * Only the server writes either, through record_stay(), and only for a visit it has
--     already counted. Nothing here says who the visitor is: the hash is the same
--     per-museum one as in museum_visits.
--   * visitor_report() turns them into one summary for the artist asking.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

alter table public.museum_visits
  add column seconds integer not null default 0 check (seconds between 0 and 14400),
  -- past the first door at all
  add column went_in boolean not null default false,
  -- the last room they were seen in (null at the door, and once that room is gone)
  add column last_room uuid references public.rooms (id) on delete set null,
  add column reached_end boolean not null default false;
create index museum_visits_last_room_idx on public.museum_visits (last_room) where last_room is not null;

create table public.museum_stays (
  museum_id uuid not null references public.museums (id) on delete cascade,
  visit_day date not null,
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  -- one or the other
  room_id uuid references public.rooms (id) on delete cascade,
  artwork_id uuid references public.artworks (id) on delete cascade,
  seconds integer not null check (seconds between 1 and 14400),
  constraint museum_stays_one_place check (num_nonnulls(room_id, artwork_id) = 1),
  constraint museum_stays_once unique nulls not distinct (museum_id, visit_day, visitor_hash, room_id, artwork_id)
);
create index museum_stays_room_idx on public.museum_stays (room_id) where room_id is not null;
create index museum_stays_artwork_idx on public.museum_stays (artwork_id) where artwork_id is not null;

-- ---------------------------------------------------------------------------
-- Writing: the server, for a visit it has counted
-- ---------------------------------------------------------------------------

-- Adds to a visit what happened since the last report. `p_rooms` and `p_pieces` are lists of
-- {"id": uuid, "seconds": integer}; anything that isn't in this museum is ignored, and no visit
-- can grow past four hours, whatever a browser claims.
create function public.record_stay(
  p_museum uuid,
  p_visitor text,
  p_seconds integer,
  p_last_room uuid,
  p_reached_end boolean,
  p_rooms jsonb,
  p_pieces jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today constant date := (now() at time zone 'utc')::date;
  visit public.museum_visits;
begin
  if p_seconds < 1 then
    return;
  end if;
  -- a visit that began before midnight is still that visit
  select * into visit
  from public.museum_visits v
  where v.museum_id = p_museum and v.visitor_hash = p_visitor and v.visit_day >= today - 1
  order by v.visit_day desc
  limit 1
  for update;
  if not found then
    return;
  end if;

  update public.museum_visits v
  set seconds = least(v.seconds + p_seconds, 14400),
      went_in = v.went_in or p_last_room is not null or coalesce(p_reached_end, false),
      last_room = coalesce((select r.id from public.rooms r where r.id = p_last_room and r.museum_id = p_museum), v.last_room),
      reached_end = v.reached_end or coalesce(p_reached_end, false)
  where v.id = visit.id;

  insert into public.museum_stays as s (museum_id, visit_day, visitor_hash, room_id, artwork_id, seconds)
  select p_museum, visit.visit_day, p_visitor, t.room_id, t.artwork_id, t.seconds
  from (
    select r.id as room_id, null::uuid as artwork_id, least(sum(x.seconds), 14400)::integer as seconds
    from jsonb_to_recordset(coalesce(p_rooms, '[]')) as x (id uuid, seconds integer)
    join public.rooms r on r.id = x.id and r.museum_id = p_museum
    where x.seconds > 0
    group by r.id
    union all
    select null::uuid, a.id, least(sum(x.seconds), 14400)::integer
    from jsonb_to_recordset(coalesce(p_pieces, '[]')) as x (id uuid, seconds integer)
    join public.artworks a on a.id = x.id
    where x.seconds > 0
      and exists (
        select 1 from public.placements p join public.rooms r on r.id = p.room_id
        where p.artwork_id = a.id and r.museum_id = p_museum
      )
    group by a.id
  ) t
  on conflict on constraint museum_stays_once
    do update set seconds = least(s.seconds + excluded.seconds, 14400);

  -- a little over a year is enough to compare with the same season
  delete from public.museum_stays s where s.museum_id = p_museum and s.visit_day < today - 400;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading: one summary, for the museum's own artist
-- ---------------------------------------------------------------------------

-- The last `p_days` days in the signed-in artist's museum. "Typical" times are medians: one
-- tab left open over lunch would drag an average anywhere. Null without a museum or the plan.
create function public.visitor_report(p_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  span constant integer := least(greatest(coalesce(p_days, 28), 7), 365);
  today constant date := (now() at time zone 'utc')::date;
  first_day constant date := today - span + 1;
  mine public.museums;
begin
  select m.* into mine
  from public.museums m
  join public.profiles p on p.id = m.owner_id
  where m.owner_id = (select auth.uid()) and p.plan in ('curator', 'patron');
  if not found then
    return null;
  end if;

  return (
    with
      visits as (
        select * from public.museum_visits v where v.museum_id = mine.id and v.visit_day >= first_day
      ),
      -- visits that sent word of themselves: the others closed the tab at once, or were counted before times were
      timed as (select * from visits where seconds > 0),
      stays as (
        select * from public.museum_stays s where s.museum_id = mine.id and s.visit_day >= first_day
      )
    select jsonb_build_object(
      'days', (
        select jsonb_agg(jsonb_build_object(
          'day', d::date,
          'visitors', (select count(*) from visits where visits.visit_day = d::date)
        ) order by d)
        from generate_series(first_day, today, interval '1 day') as d
      ),
      'visitors', (select count(distinct visitor_hash) from visits),
      'returning', (
        select count(*) from (select 1 from visits group by visitor_hash having count(*) > 1) again
      ),
      -- null when nobody could have come: the museum wasn't there for all of the earlier period
      'before', case when mine.created_at::date <= first_day - span then (
        select count(distinct v.visitor_hash) from public.museum_visits v
        where v.museum_id = mine.id and v.visit_day >= first_day - span and v.visit_day < first_day
      ) end,
      'timed', (select count(*) from timed),
      'seconds', (select round(percentile_cont(0.5) within group (order by seconds)) from timed),
      'atTheDoor', (select count(*) from timed where not went_in),
      'reachedEnd', (select count(*) from timed where reached_end),
      'rooms', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', r.id, 'visits', r.visits, 'seconds', r.seconds,
          'left', (select count(*) from timed where timed.last_room = r.id and not timed.reached_end)
        ))
        from (
          select room_id as id, count(*) as visits, round(percentile_cont(0.5) within group (order by seconds)) as seconds
          from stays where room_id is not null group by room_id
        ) r
      ), '[]'),
      'pieces', coalesce((
        select jsonb_agg(jsonb_build_object('id', w.id, 'visits', w.visits, 'seconds', w.seconds) order by w.visits desc, w.seconds desc)
        from (
          select artwork_id as id, count(*) as visits, round(percentile_cont(0.5) within group (order by seconds)) as seconds
          from stays where artwork_id is not null
          group by artwork_id
          order by count(*) desc, 3 desc
          limit 500
        ) w
      ), '[]')
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

alter table public.museum_stays enable row level security;
revoke all on public.museum_stays from anon, authenticated;

-- owners read their visits as before; how long each lasted comes only through the report
revoke select on public.museum_visits from authenticated;
grant select (id, museum_id, visitor_hash, visited_at, visit_day) on public.museum_visits to authenticated;

revoke execute on function public.record_stay(uuid, text, integer, uuid, boolean, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.record_stay(uuid, text, integer, uuid, boolean, jsonb, jsonb) to service_role;
revoke execute on function public.visitor_report(integer) from public, anon;
grant execute on function public.visitor_report(integer) to authenticated;
