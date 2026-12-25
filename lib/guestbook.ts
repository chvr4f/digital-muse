import "server-only";
import { read } from "@/lib/supabase/read";
import type { createClient } from "@/lib/supabase/server";
import type { GuestbookEntry, GuestbookPage } from "@/components/museum/types";
import type { StudioEntry } from "@/app/studio/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Row = { id: string; user_id: string | null; guest_name: string | null; body: string; created_at: string };

/** Entries shown at a time, in the museum and in the Studio. */
export const GUESTBOOK_PAGE = 10;
export const STUDIO_GUESTBOOK_PAGE = 30;
export const ENTRY_COLUMNS = "id, user_id, guest_name, body, created_at" as const;

/** Names and pictures for the entries' authors (only what member_cards lets this reader see). */
export async function withAuthors<R extends Row>(supabase: Supabase, rows: R[]) {
  const ids = [...new Set(rows.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
  const { data } = ids.length ? await supabase.rpc("member_cards", { ids }) : { data: [] };
  const cards = new Map((data ?? []).map((c) => [c.id, c]));
  return rows.map((r) => {
    const card = r.user_id ? cards.get(r.user_id) : undefined;
    const entry: GuestbookEntry = {
      id: r.id,
      body: r.body,
      createdAt: r.created_at,
      author: { id: r.user_id, name: r.guest_name ?? (card?.display_name?.trim() || "A visitor"), avatarUrl: card?.avatar_url ?? null },
    };
    return { row: r, entry };
  });
}

/** A page of a museum's visible entries, newest first, older than `before` when given. */
export async function visibleEntries(supabase: Supabase, museumId: string, before?: string): Promise<GuestbookPage> {
  let query = supabase
    .from("guestbook_entries")
    .select(ENTRY_COLUMNS)
    .eq("museum_id", museumId)
    .eq("is_hidden", false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(GUESTBOOK_PAGE + 1);
  if (before) query = query.lt("created_at", before);
  const rows = read(await query, "a guestbook");
  const named = await withAuthors(supabase, rows.slice(0, GUESTBOOK_PAGE));
  return { entries: named.map((n) => n.entry), more: rows.length > GUESTBOOK_PAGE };
}

/** How many visible entries a museum's guestbook holds. */
export async function countVisibleEntries(supabase: Supabase, museumId: string) {
  const { count } = await supabase
    .from("guestbook_entries")
    .select("id", { count: "exact", head: true })
    .eq("museum_id", museumId)
    .eq("is_hidden", false);
  return count ?? 0;
}

/** A page of every entry in a guestbook, hidden ones too (for its owner: RLS shows them only to them). */
export async function allEntries(
  supabase: Supabase,
  museumId: string,
  before?: string,
): Promise<{ entries: StudioEntry[]; more: boolean }> {
  let query = supabase
    .from("guestbook_entries")
    .select(`${ENTRY_COLUMNS}, is_hidden, is_pending`)
    .eq("museum_id", museumId)
    .eq("is_pending", false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(STUDIO_GUESTBOOK_PAGE + 1);
  if (before) query = query.lt("created_at", before);
  const rows = read(await query, "a guestbook");
  const named = await withAuthors(supabase, rows.slice(0, STUDIO_GUESTBOOK_PAGE));
  return { entries: named.map((n) => ({ ...n.entry, hidden: n.row.is_hidden, waiting: false })), more: rows.length > STUDIO_GUESTBOOK_PAGE };
}

/** Guests' entries waiting for the artist, oldest first (never more than fifty: the database holds the door). */
export async function waitingEntries(supabase: Supabase, museumId: string): Promise<StudioEntry[]> {
  const rows = read(
    await supabase
      .from("guestbook_entries")
      .select(ENTRY_COLUMNS)
      .eq("museum_id", museumId)
      .eq("is_pending", true)
      .order("created_at")
      .limit(50),
    "the entries waiting to be let in",
  );
  const named = await withAuthors(supabase, rows);
  return named.map((n) => ({ ...n.entry, hidden: true, waiting: true }));
}
