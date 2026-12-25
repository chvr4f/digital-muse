-- Letters to Muse itself, from the contact page. Until now that page only offered an address.

create type public.contact_topic as enum ('museum', 'plan', 'trouble', 'rights', 'press', 'other');

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  -- a member's letters go when their account does
  user_id uuid references public.profiles (id) on delete cascade,
  topic public.contact_topic not null default 'other',
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  message text not null check (char_length(message) between 1 and 4000),
  status public.enquiry_status not null default 'new',
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);
create index contact_messages_new_idx on public.contact_messages (created_at) where status = 'new';
create index contact_messages_user_idx on public.contact_messages (user_id);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select, delete on public.contact_messages to authenticated;
grant update (status) on public.contact_messages to authenticated;
create policy "contact: admins read" on public.contact_messages for select to authenticated using ((select public.is_admin()));
create policy "contact: admins file" on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "contact: admins delete" on public.contact_messages for delete to authenticated using ((select public.is_admin()));

-- Server only. Three a day per visitor, three hundred a day in all.
create function public.send_contact(
  p_user uuid, p_who text[], p_topic public.contact_topic, p_name text, p_email text, p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.contact_messages c where c.created_at > now() - interval '1 day') >= 300 then
    raise exception 'rate_limit:contact' using errcode = 'P0001';
  end if;
  perform public.count_guest(p_who, 'contact', 3);
  insert into public.contact_messages (user_id, topic, name, email, message)
  values (p_user, p_topic, p_name, p_email, p_message);
end;
$$;
revoke execute on function public.send_contact(uuid, text[], public.contact_topic, text, text, text) from public, anon, authenticated;
grant execute on function public.send_contact(uuid, text[], public.contact_topic, text, text, text) to service_role;
