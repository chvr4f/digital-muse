-- Studio: save a room's wall layout and the order of rooms, each in one transaction.
-- Both run as the caller (security invoker), so row level security still decides
-- what they may touch; they only add atomicity the client can't get on its own.

-- Replaces every placement in a room with `p_layout`, a JSON array of
-- {"artwork_id": uuid, "wall_slot": int}. Swaps and moves land together.
create function public.save_room_layout(p_room uuid, p_layout jsonb)
returns setof public.placements
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.owns_museum(public.room_museum(p_room)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  delete from public.placements where room_id = p_room;

  return query
    insert into public.placements (room_id, artwork_id, wall_slot, order_index)
    select p_room, (item ->> 'artwork_id')::uuid, (item ->> 'wall_slot')::integer, (item ->> 'wall_slot')::integer
    from jsonb_array_elements(coalesce(p_layout, '[]'::jsonb)) as item
    returning *;
end;
$$;

-- Puts the member's rooms in the given order (first id = first room visitors enter).
create function public.reorder_rooms(p_rooms uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  museum uuid;
begin
  if (select count(distinct r.museum_id) from public.rooms r where r.id = any (p_rooms)) <> 1 then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select r.museum_id into museum from public.rooms r where r.id = p_rooms[1];
  if not public.owns_museum(museum) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update public.rooms r
  set order_index = o.position - 1
  from unnest(p_rooms) with ordinality as o (id, position)
  where r.id = o.id;
end;
$$;

revoke execute on function public.save_room_layout(uuid, jsonb) from public, anon;
grant execute on function public.save_room_layout(uuid, jsonb) to authenticated;
revoke execute on function public.reorder_rooms(uuid[]) from public, anon;
grant execute on function public.reorder_rooms(uuid[]) to authenticated;
