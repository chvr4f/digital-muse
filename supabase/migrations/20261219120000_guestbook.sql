-- The guestbook (social phase 3).
--  * The artist sees who wrote every entry in their guestbook, hidden ones too
--    (member_cards only named the authors of visible entries).
--  * Reports name something that exists and that the reporter could see, and
--    come at most 10 an hour, so the moderation queue can't be flooded.

-- ---------------------------------------------------------------------------
-- member_cards: authors of any entry in a guestbook you own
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
      or exists (
        select 1 from public.guestbook_entries g
        where g.user_id = p.id and public.owns_museum(g.museum_id)
      )
      or exists (select 1 from public.follows f where f.follower_id = p.id and f.artist_id = (select auth.uid()))
      or exists (
        select 1 from public.admires a join public.artworks w on w.id = a.artwork_id
        where a.user_id = p.id and w.owner_id = (select auth.uid())
      )
    );
$$;

revoke execute on function public.member_cards(uuid[]) from public;
grant execute on function public.member_cards(uuid[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reports: a real, visible target; 10 an hour
-- ---------------------------------------------------------------------------

create function public.check_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- one report at a time per member, so the count below holds
  perform 1 from public.profiles where id = new.reporter_id for update;
  if (
    select count(*) from public.rate_limit_events
    where user_id = new.reporter_id and action = 'report' and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'rate_limit:reports' using errcode = 'P0001', hint = 'Up to 10 reports an hour.';
  end if;

  if not (
    case new.target_type
      when 'guestbook' then exists (
        select 1 from public.guestbook_entries g
        where g.id = new.target_id and not g.is_hidden and public.museum_is_public(g.museum_id)
      )
      when 'artwork' then public.artwork_is_public(new.target_id)
      when 'museum' then public.museum_is_public(new.target_id)
      else false
    end
  ) then
    raise exception 'report:not_found' using errcode = 'P0001', hint = 'Reports name something visitors can see.';
  end if;

  delete from public.rate_limit_events where user_id = new.reporter_id and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action, scope) values (new.reporter_id, 'report', new.target_id);
  return new;
end;
$$;

revoke execute on function public.check_report() from public, anon, authenticated;

create trigger reports_check before insert on public.reports
  for each row execute function public.check_report();
