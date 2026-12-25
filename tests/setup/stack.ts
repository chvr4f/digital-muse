import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Members, museums and works for tests, on the local Supabase only. Everything is made with
 * fresh throwaway accounts and goes with them in `cleanUp()`, so the tests can run beside
 * whatever else the database holds.
 */

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const need = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing: run "npx supabase start" and fill in .env.local (see .env.example)`);
  return value;
};

export const URL_ = need("NEXT_PUBLIC_SUPABASE_URL");
if (!["127.0.0.1", "localhost"].includes(new URL(URL_).hostname)) {
  throw new Error(`These tests write to the database, so they only run against a local one, not ${new URL(URL_).hostname}`);
}
const PUBLISHABLE = need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Past every rule, as the server's own jobs are. */
export const server = createClient<Database>(URL_, need("SUPABASE_SECRET_KEY"), options);
/** A visitor without an account. */
export const visitor = createClient<Database>(URL_, PUBLISHABLE, options);

const made: string[] = [];

export type Member = Awaited<ReturnType<typeof member>>;

/** A new member, signed in with their own client. */
export async function member(name = "Test Member", plan: "resident" | "curator" | "patron" = "resident") {
  const email = `test-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { data, error } = await server.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) throw error;
  const id = data.user.id;
  made.push(id);
  if (plan !== "resident") must(await server.from("profiles").update({ plan }).eq("id", id));
  const db = createClient<Database>(URL_, PUBLISHABLE, options);
  const { error: refused } = await db.auth.signInWithPassword({ email, password });
  if (refused) throw refused;
  return { id, email, password, name, db };
}

/** An artist with an open museum, one room and `works` pieces on its walls. */
export async function artist({
  plan = "resident",
  works = 2,
  open = true,
  picture,
}: {
  plan?: "resident" | "curator" | "patron";
  works?: number;
  open?: boolean;
  /** An address to show for every piece, for tests that look at them. */
  picture?: string;
} = {}) {
  const me = await member("Test Artist", plan);
  const slug = `test-${randomUUID().slice(0, 12)}`;
  const museum = must(await me.db.from("museums").insert({ name: "Test Museum", slug, onboarding_step: 8 }).select().single());
  const room = must(await me.db.from("rooms").insert({ museum_id: museum.id, name: "First Room" }).select().single());
  const pieces = await Promise.all(Array.from({ length: works }, (_, i) => piece(me, `Piece ${i + 1}`, picture ? { image_url: picture, image_width: 1200, image_height: 895 } : {})));
  if (works) await hang(me, room.id, pieces.map((p) => p.id));
  if (open) must(await me.db.from("museums").update({ is_published: true }).eq("id", museum.id));
  return { ...me, museum, room, pieces, slug };
}

/** A piece in the library, with files that are only names. */
export async function piece(me: Pick<Member, "id" | "db">, title: string, more: object = {}) {
  const path = `${me.id}/${randomUUID()}.webp`;
  return must(
    await me.db
      .from("artworks")
      .insert({ title, image_path: path, image_url: `${URL_}/storage/v1/object/public/artworks/${path}`, ...more })
      .select()
      .single(),
  );
}

export async function hang(me: Pick<Member, "db">, room: string, artworks: string[]) {
  return must(
    await me.db.rpc("save_room_layout", {
      p_room: room,
      p_layout: artworks.map((artwork_id, wall_slot) => ({ artwork_id, wall_slot })),
    }),
  );
}

/** What a query gave, or its error thrown. */
export function must<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error;
  return data as NonNullable<T>;
}

/** A day before or after today, as the database writes dates. */
export const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** The accounts made here, and with them everything they own. */
export async function cleanUp() {
  // one by one: two members who follow each other, deleted at once, wait for each other's rows
  for (const id of made.splice(0)) {
    const { error } = await server.auth.admin.deleteUser(id);
    // 404: the test itself closed the account
    if (error && error.status !== 404) throw new Error(`Couldn't delete the test account ${id}: ${error.message}`);
  }
}
