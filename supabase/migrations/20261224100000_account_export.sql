-- Downloading everything you've put into Muse: five times a day, counted with the other
-- daily allowances (it reads every row and every picture a member has).
create or replace function public.take_ai_allowance(p_action text, p_scope uuid default null)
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

  allowed := case p_action when 'ai_suggest' then 20 when 'ai_curate' then 5 when 'data_export' then 5 end;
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
