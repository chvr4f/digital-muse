# Muse

Muse gives artists a museum of their own on the web. An artist uploads their work, hangs it in rooms, and shares
one link; visitors walk through in 3D, or read the same museum as a plain page.

- **The landing page** (`/`) is itself a museum: scrolling walks the camera through its rooms.
- **A member's museum** (`/m/<name>`) has rooms, wall labels, an audio guide, a guestbook, a page per work and, on
  phones, "see it on your wall" at true size.
- **The Studio** (`/studio`) is where artists work: the library, the room editor, exhibitions with dates, enquiries,
  visitors, print sheets, settings.
- **A demo museum** (`/demo`) needs no account and no database.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, React Three Fiber, GSAP, Framer Motion, and
Supabase (sign-in, Postgres, file storage, live presence).

## Run it

You need Node 24 and Docker (for the local Supabase).

```bash
npm install
cp .env.example .env.local
npx supabase start       # the first time, it downloads its images
npx supabase status      # prints the URL and the two keys for .env.local
npm run dev              # http://localhost:3000
```

`supabase start` on a new machine also runs the migrations and [supabase/seed.sql](supabase/seed.sql), which makes two
members, both with the password `muse-demo-1234`:

| Email | Where sign-in leads |
| --- | --- |
| `demo@muse.local` | the Studio, with a finished museum |
| `new@muse.local` | the first steps, with no museum yet |

Local emails (confirmations, password resets) aren't sent: read them at http://127.0.0.1:54324.

Google sign-in and the AI are optional. To turn them on:

- **Google sign-in:** put `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in
  `supabase/.env`, then restart Supabase.
- **AI suggestions:** put a free Groq key in `.env.local`, or set `AI_PROVIDER=fake` for canned answers.

To reach `/admin` (reports and letters), set `is_admin` to true on your row in `profiles`, in the local dashboard at
http://127.0.0.1:54323.

## Check it

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm run check` | lint, types, unit tests, build | the two public Supabase values in `.env.local` |
| `npm run test:db` | who may read and write what, plan limits, visit counting | local Supabase |
| `npm run test:e2e` | the site in Chrome, as a visitor, a collector and an artist | local Supabase and a running site |

The browser tests open http://localhost:3000; set `BASE_URL` to test another address. Both suites make their own
accounts and delete them, and refuse to run against anything but a local Supabase.
[.github/workflows/check.yml](.github/workflows/check.yml) runs everything on each push to `main` and each pull request.

## Find your way

| Folder | What's in it |
| --- | --- |
| [app/](app) | Routes. Each area keeps its Server Actions in `actions.ts` and its queries in `data.ts` |
| [components/scene/](components/scene) | The landing page's 3D museum |
| [components/room/](components/room) | One 3D room, shared by members' museums, the editor and the first steps |
| [components/museum/](components/museum) | A member's museum: the walk, the plain page, guestbook, enquiries |
| [components/studio/](components/studio) | The Studio, and its small UI kit in `ui.tsx` |
| [lib/](lib) | Logic without a screen: room layouts, plans, money, sizes, AI, AR files |
| [lib/validation/](lib/validation) | The zod schemas every Server Action starts with |
| [supabase/migrations/](supabase/migrations) | The database: tables, access rules, counters, limits |

A few things that aren't obvious from the code:

- **The database decides who may do what.** Every table has row level security, and limits and counters live in
  triggers. The app checks too, but only to give a kinder message.
- **Plan limits exist twice**, in [lib/plans.ts](lib/plans.ts) and in the SQL function `plan_limit()`. Change both;
  `npm run test:db` fails when they differ.
- **New pages rendered per request belong in the list in [lib/csp.ts](lib/csp.ts).** Otherwise they get the looser
  security policy meant for static pages.
- **The landing scene is close to its limit.** It uses most of each frame on a laptop without a fan, so measure before
  adding a light, an effect or a reflection.
- **The page never scrolls by itself.** Only a click may move the visitor.
- **Every 3D view has a way out.** Without WebGL, or when the graphics fail midway, people get the plain page.
- **A failed query isn't an empty answer.** Pages pass what they depend on through `read()`
  ([lib/supabase/read.ts](lib/supabase/read.ts)), so an outage shows "Try again", never bare walls.

After changing the database, run `npx supabase migration up`, then `npm run db:types`. `npx supabase db reset` also
works, but it deletes your local accounts and pictures.

## Put it online

1. Create a Supabase project and link it: `npx supabase link`.
2. Send it the migrations: `npx supabase db push --dry-run` to look, then without `--dry-run`. Don't send the seed: its
   passwords are public.
3. In the Supabase dashboard, under Authentication:
   - set the site URL, and allow `https://<your address>/**` as a redirect;
   - paste the files from [supabase/templates/](supabase/templates) into Email Templates;
   - turn on Google, if you want it;
   - connect an email provider. The built-in one only sends a few emails an hour.
4. Set the variables from [.env.example](.env.example) on your host. `SUPABASE_SECRET_KEY` and `GROQ_API_KEY` must
   stay on the server.
5. Before opening to the public, have the [privacy page](app/%28pages%29/privacy/page.tsx) and the
   [terms](app/%28pages%29/terms/page.tsx) reviewed. The terms are still a placeholder.

Paid plans are described, but nothing charges for them yet: choosing one records the wish, and you set `plan` on the
member's row in `profiles`.

## Credits

The sculptures and paintings, with their museums and licences, are listed on `/credits`, from
[lib/credits.ts](lib/credits.ts). When you add a model or a picture, add its credit there.
