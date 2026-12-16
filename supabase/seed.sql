-- Local development only (`npx supabase db reset` runs this after the migrations).
-- Two confirmed members, both with the password muse-demo-1234:
--   demo@muse.local  has a finished museum, so signing in lands in /studio
--   new@muse.local   has no museum yet, so signing in lands in /onboarding

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
values
  (
    '00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
    'authenticated', 'authenticated', 'demo@muse.local',
    extensions.crypt('muse-demo-1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"display_name":"Demo Artist"}', now(), now(),
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222',
    'authenticated', 'authenticated', 'new@muse.local',
    extensions.crypt('muse-demo-1234', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{"display_name":"New Artist"}', now(), now(),
    '', '', '', ''
  );

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email in ('demo@muse.local', 'new@muse.local');

-- The profile rows come from the on_auth_user_created trigger.

insert into public.museums (owner_id, name, slug, room_style, is_published, onboarding_step)
values ('11111111-1111-4111-8111-111111111111', 'The Demo Collection', 'demo-collection', 'classic_wood', true, 8);

insert into public.rooms (museum_id, name, order_index)
select id, 'The First Room', 0 from public.museums where slug = 'demo-collection';
