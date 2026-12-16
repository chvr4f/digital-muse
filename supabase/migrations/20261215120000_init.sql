-- Muse: accounts, museums, artworks, rooms and wall placements.
--
-- Access model (row level security on every table):
--   * owners read and write only their own rows;
--   * anyone (signed in or not) can read a published museum and what hangs in it:
--     its rooms, placements, the placed artworks and the owner's public profile;
--   * `profiles.plan` is not writable by users (billing sets it), and plan limits
--     are enforced here as well as in the app.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.plan_tier as enum ('resident', 'curator', 'patron');
create type public.room_style as enum ('classic_wood', 'white_cube', 'stone_hall', 'dark_gallery');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Slugs that would collide with routes or subdomains.
create function public.is_reserved_slug(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select candidate = any (array[
    'admin', 'api', 'app', 'assets', 'auth', 'blog', 'credits', 'demo', 'docs', 'help',
    'login', 'logout', 'm', 'mail', 'muse', 'onboarding', 'pricing', 'privacy', 'signup',
    'static', 'status', 'studio', 'support', 'terms', 'www'
  ]);
$$;

-- '#rrggbb' colours only.
create function public.is_hex_palette(colors text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(c ~ '^#[0-9a-f]{6}$'), true) from unnest(colors) as c;
$$;

-- How many artworks and rooms a plan allows; null = unlimited.
-- Keep in step with PLAN_LIMITS in lib/plans.ts.
create function public.plan_limit(tier public.plan_tier, kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when tier = 'resident' and kind = 'artworks' then 20
    when tier = 'resident' and kind = 'rooms' then 1
    else null
  end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  bio text check (char_length(bio) <= 2000),
  avatar_url text check (char_length(avatar_url) <= 2048),
  plan public.plan_tier not null default 'resident',
  -- the plan picked on the pricing page; shown as the upgrade target until billing exists
  requested_plan public.plan_tier,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.museums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' and not public.is_reserved_slug(slug)),
  room_style public.room_style not null default 'classic_wood',
  is_published boolean not null default false,
  -- onboarding resumes here after a refresh; 8 = finished (the studio opens from then on)
  onboarding_step smallint not null default 1 check (onboarding_step between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.artworks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  image_url text not null check (char_length(image_url) <= 2048),
  -- storage paths ({owner_id}/{uuid}.webp and its thumbnail), kept to delete the files
  image_path text not null check (char_length(image_path) <= 512),
  thumb_url text check (char_length(thumb_url) <= 2048),
  thumb_path text check (char_length(thumb_path) <= 512),
  -- pixel size, so frames have the right shape before the image loads
  image_width integer check (image_width > 0),
  image_height integer check (image_height > 0),
  title text check (char_length(title) <= 200),
  year smallint check (year between 1 and 3000),
  medium text check (char_length(medium) <= 120),
  width_cm numeric(7, 1) check (width_cm > 0),
  height_cm numeric(7, 1) check (height_cm > 0),
  story text check (char_length(story) <= 5000),
  tags text[] not null default '{}' check (cardinality(tags) <= 30),
  palette text[] not null default '{}' check (cardinality(palette) <= 8 and public.is_hex_palette(palette)),
  price numeric(12, 2) check (price >= 0),
  for_sale boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  museum_id uuid not null references public.museums (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  order_index integer not null default 0,
  -- null = the museum's room style
  style public.room_style,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.placements (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  wall_slot integer not null check (wall_slot between 0 and 23),
  order_index integer not null default 0,
  -- deferred, so two pieces can swap slots in one statement or transaction
  constraint placements_slot_unique unique (room_id, wall_slot) deferrable initially deferred,
  constraint placements_artwork_unique unique (room_id, artwork_id)
);

create index artworks_owner_created_idx on public.artworks (owner_id, created_at desc);
create index artworks_tags_idx on public.artworks using gin (tags);
create index rooms_museum_order_idx on public.rooms (museum_id, order_index);
create index placements_artwork_idx on public.placements (artwork_id);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger museums_updated_at before update on public.museums
  for each row execute function public.set_updated_at();
create trigger artworks_updated_at before update on public.artworks
  for each row execute function public.set_updated_at();
create trigger rooms_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- New accounts get a profile
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  wanted text := meta ->> 'requested_plan';
begin
  insert into public.profiles (id, display_name, avatar_url, requested_plan)
  values (
    new.id,
    left(nullif(trim(coalesce(meta ->> 'display_name', meta ->> 'full_name', meta ->> 'name')), ''), 80),
    meta ->> 'avatar_url',
    case when wanted in ('curator', 'patron') then wanted::public.plan_tier end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Plan limits (the app checks first and explains; these are the backstop)
-- ---------------------------------------------------------------------------

create function public.enforce_artwork_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tier public.plan_tier;
  allowed integer;
begin
  -- someone else's row: leave it to row level security to refuse
  if auth.uid() is not null and new.owner_id is distinct from auth.uid() then
    return new;
  end if;
  -- lock the owner's profile so parallel uploads are counted one at a time
  select plan into tier from public.profiles where id = new.owner_id for update;
  allowed := public.plan_limit(tier, 'artworks');
  if allowed is not null
     and (select count(*) from public.artworks where owner_id = new.owner_id) >= allowed then
    raise exception 'plan_limit:artworks' using errcode = 'P0001',
      hint = format('The %s plan holds up to %s artworks.', tier, allowed);
  end if;
  return new;
end;
$$;

create trigger artworks_plan_limit before insert on public.artworks
  for each row execute function public.enforce_artwork_limit();

create function public.enforce_room_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  tier public.plan_tier;
  allowed integer;
begin
  select owner_id into owner from public.museums where id = new.museum_id;
  -- someone else's museum: leave it to row level security to refuse
  if auth.uid() is not null and owner is distinct from auth.uid() then
    return new;
  end if;
  select plan into tier from public.profiles where id = owner for update;
  allowed := public.plan_limit(tier, 'rooms');
  if allowed is not null
     and (select count(*) from public.rooms where museum_id = new.museum_id) >= allowed then
    raise exception 'plan_limit:rooms' using errcode = 'P0001',
      hint = format('The %s plan has %s room.', tier, allowed);
  end if;
  return new;
end;
$$;

create trigger rooms_plan_limit before insert on public.rooms
  for each row execute function public.enforce_room_limit();

-- ---------------------------------------------------------------------------
-- Access checks used by the policies (security definer: no policy recursion)
-- ---------------------------------------------------------------------------

create function public.owns_museum(museum uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.museums where id = museum and owner_id = (select auth.uid()));
$$;

create function public.museum_is_public(museum uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.museums where id = museum and is_published);
$$;

create function public.room_museum(room uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select museum_id from public.rooms where id = room;
$$;

create function public.artwork_is_public(artwork uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.placements p
    join public.rooms r on r.id = p.room_id
    join public.museums m on m.id = r.museum_id
    where p.artwork_id = artwork and m.is_published
  );
$$;

create function public.profile_is_public(profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.museums where owner_id = profile and is_published);
$$;

-- Live slug check for onboarding: true when nobody else holds it (RLS would hide drafts).
create function public.slug_available(candidate text)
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
    );
$$;

-- ---------------------------------------------------------------------------
-- Privileges: no direct writes for anonymous visitors; users can't touch `plan`
-- ---------------------------------------------------------------------------

revoke insert, update, delete on all tables in schema public from anon;
revoke insert, update on public.profiles from authenticated;
grant update (display_name, bio, avatar_url, requested_plan) on public.profiles to authenticated;

revoke execute on function public.slug_available(text) from public, anon;
grant execute on function public.slug_available(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.enforce_artwork_limit() from public, anon, authenticated;
revoke execute on function public.enforce_room_limit() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.museums enable row level security;
alter table public.artworks enable row level security;
alter table public.rooms enable row level security;
alter table public.placements enable row level security;

-- profiles
create policy "profiles: read own or published"
  on public.profiles for select to anon, authenticated
  using (id = (select auth.uid()) or public.profile_is_public(id));
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- museums
create policy "museums: read own or published"
  on public.museums for select to anon, authenticated
  using (owner_id = (select auth.uid()) or is_published);
create policy "museums: create own"
  on public.museums for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "museums: update own"
  on public.museums for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "museums: delete own"
  on public.museums for delete to authenticated
  using (owner_id = (select auth.uid()));

-- artworks
create policy "artworks: read own or hung in a published museum"
  on public.artworks for select to anon, authenticated
  using (owner_id = (select auth.uid()) or public.artwork_is_public(id));
create policy "artworks: create own"
  on public.artworks for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "artworks: update own"
  on public.artworks for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "artworks: delete own"
  on public.artworks for delete to authenticated
  using (owner_id = (select auth.uid()));

-- rooms
create policy "rooms: read own or published"
  on public.rooms for select to anon, authenticated
  using (public.owns_museum(museum_id) or public.museum_is_public(museum_id));
create policy "rooms: create in own museum"
  on public.rooms for insert to authenticated
  with check (public.owns_museum(museum_id));
create policy "rooms: update own"
  on public.rooms for update to authenticated
  using (public.owns_museum(museum_id))
  with check (public.owns_museum(museum_id));
create policy "rooms: delete own"
  on public.rooms for delete to authenticated
  using (public.owns_museum(museum_id));

-- placements: only your own artworks, in your own rooms
create policy "placements: read own or published"
  on public.placements for select to anon, authenticated
  using (
    public.owns_museum(public.room_museum(room_id))
    or public.museum_is_public(public.room_museum(room_id))
  );
create policy "placements: create own"
  on public.placements for insert to authenticated
  with check (
    public.owns_museum(public.room_museum(room_id))
    and exists (select 1 from public.artworks a where a.id = artwork_id and a.owner_id = (select auth.uid()))
  );
create policy "placements: update own"
  on public.placements for update to authenticated
  using (public.owns_museum(public.room_museum(room_id)))
  with check (
    public.owns_museum(public.room_museum(room_id))
    and exists (select 1 from public.artworks a where a.id = artwork_id and a.owner_id = (select auth.uid()))
  );
create policy "placements: delete own"
  on public.placements for delete to authenticated
  using (public.owns_museum(public.room_museum(room_id)));

-- ---------------------------------------------------------------------------
-- Storage: public-read bucket, each user writes only under {user_id}/
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artworks', 'artworks', true, 15728640, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "artworks bucket: read own files"
  on storage.objects for select to authenticated
  using (bucket_id = 'artworks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "artworks bucket: upload into own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'artworks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "artworks bucket: replace own files"
  on storage.objects for update to authenticated
  using (bucket_id = 'artworks' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'artworks' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "artworks bucket: delete own files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'artworks' and (storage.foldername(name))[1] = (select auth.uid())::text);
