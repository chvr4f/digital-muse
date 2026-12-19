-- AI help: curator's notes on placements, and a daily allowance for AI requests.

-- ---------------------------------------------------------------------------
-- Curator's notes: one short line per piece, in the room it hangs in. They live on the
-- placement, not the artwork, so the artist's own story is never touched.
-- ---------------------------------------------------------------------------

alter table public.placements
  add column note text check (note is null or char_length(note) between 1 and 240);

-- Same as before, plus notes: a piece keeps its note when it moves within the room,
-- unless the layout item carries "note" (a string sets it, null or "" clears it).
create or replace function public.save_room_layout(p_room uuid, p_layout jsonb)
returns setof public.placements
language plpgsql
security invoker
set search_path = ''
as $$
declare
  kept jsonb;
begin
  if not public.owns_museum(public.room_museum(p_room)) then
    raise exception 'not_found' using errcode = 'P0002';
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

-- ---------------------------------------------------------------------------
-- AI allowance: label suggestions 20 a day, room curating 5 a day (Curator and Patron
-- plans only). A day is the last 24 hours. Raises 'rate_limit:<action>' or
-- 'plan_limit:ai_curate'; returns how many are left.
-- ---------------------------------------------------------------------------

create function public.take_ai_allowance(p_action text, p_scope uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  tier public.plan_tier;
  allowed integer;
  used integer;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;

  allowed := case p_action when 'ai_suggest' then 20 when 'ai_curate' then 5 end;
  if allowed is null then
    raise exception 'unknown_action' using errcode = '22023';
  end if;

  -- one member's requests are counted one at a time
  select p.plan into tier from public.profiles p where p.id = me for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_action = 'ai_curate' and tier = 'resident' then
    raise exception 'plan_limit:ai_curate' using errcode = 'P0001',
      hint = 'Room curating comes with the Curator plan.';
  end if;

  select count(*) into used from public.rate_limit_events
  where user_id = me and action = p_action and created_at > now() - interval '1 day';
  if used >= allowed then
    raise exception 'rate_limit:%', p_action using errcode = 'P0001',
      hint = format('Up to %s a day.', allowed);
  end if;

  delete from public.rate_limit_events where user_id = me and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action, scope) values (me, p_action, p_scope);
  return allowed - used - 1;
end;
$$;

-- Gives the latest one back when the AI service failed (not the member's fault).
-- Server only: a member who could call it would have no limit at all.
create function public.refund_ai_allowance(p_user uuid, p_action text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limit_events e
  where e.ctid = (
    select x.ctid from public.rate_limit_events x
    where x.user_id = p_user and x.action = p_action and x.created_at > now() - interval '1 day'
    order by x.created_at desc
    limit 1
  );
$$;

revoke execute on function public.take_ai_allowance(text, uuid) from public, anon;
grant execute on function public.take_ai_allowance(text, uuid) to authenticated;
revoke execute on function public.refund_ai_allowance(uuid, text) from public, anon, authenticated;
grant execute on function public.refund_ai_allowance(uuid, text) to service_role;
