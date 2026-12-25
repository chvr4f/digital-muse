import "server-only";
import { read } from "@/lib/supabase/read";
import type { createClient } from "@/lib/supabase/server";
import { NOTICE_PAGE, type Notice } from "@/lib/notices";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const EXCERPT = 90;

function excerpt(body: string) {
  const line = body.replace(/\s+/g, " ").trim();
  return line.length > EXCERPT ? `${line.slice(0, EXCERPT - 1).trimEnd()}…` : line;
}

/**
 * The member's latest notifications, newest first, with what they're about: who
 * (only names member_cards shows this reader), the piece, the room, the entry's
 * first words. Anything the reader can no longer see is left nameless, not invented.
 */
export async function listNotifications(supabase: Supabase, userId: string, limit = NOTICE_PAGE): Promise<Notice[]> {
  const rows = read(
    await supabase
      .from("notifications")
      .select("id, type, actor_id, target_id, count, bucket, read_at, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
    "the notifications",
  );
  if (!rows.length) return [];

  const targets = (type: string) => [
    ...new Set(rows.filter((r) => r.type === type && r.target_id).map((r) => r.target_id as string)),
  ];
  const actorIds = [...new Set(rows.flatMap((r) => (r.actor_id ? [r.actor_id] : [])))];
  const pieceIds = targets("new_admire");
  const entryIds = targets("new_guestbook");
  const roomIds = targets("new_room");
  const enquiryIds = targets("new_enquiry");

  const [cards, pieces, entries, rooms, enquiries] = await Promise.all([
    actorIds.length ? supabase.rpc("member_cards", { ids: actorIds }) : Promise.resolve({ data: [] }),
    pieceIds.length ? supabase.from("artworks").select("id, title").in("id", pieceIds) : Promise.resolve({ data: [] }),
    entryIds.length
      ? supabase.from("guestbook_entries").select("id, body, guest_name, is_pending").in("id", entryIds)
      : Promise.resolve({ data: [] }),
    roomIds.length ? supabase.from("rooms").select("id, name, museum_id").in("id", roomIds) : Promise.resolve({ data: [] }),
    enquiryIds.length
      ? supabase.from("enquiries").select("id, name, message, artwork_title").in("id", enquiryIds)
      : Promise.resolve({ data: [] }),
  ]);
  const roomRows = (rooms.data ?? []) as { id: string; name: string; museum_id: string }[];
  const museumIds = [...new Set(roomRows.map((r) => r.museum_id))];
  const { data: museums } = museumIds.length
    ? await supabase.from("museums").select("id, name, slug").in("id", museumIds)
    : { data: [] };

  const cardById = new Map(((cards.data ?? []) as { id: string; display_name: string | null; avatar_url: string | null }[]).map((c) => [c.id, c]));
  const titleById = new Map(((pieces.data ?? []) as { id: string; title: string | null }[]).map((p) => [p.id, p.title]));
  type EntryRow = { id: string; body: string; guest_name: string | null; is_pending: boolean };
  const entryById = new Map(((entries.data ?? []) as EntryRow[]).map((e) => [e.id, e]));
  type EnquiryRow = { id: string; name: string; message: string; artwork_title: string | null };
  const enquiryById = new Map(((enquiries.data ?? []) as EnquiryRow[]).map((e) => [e.id, e]));
  const roomById = new Map(roomRows.map((r) => [r.id, r]));
  const museumById = new Map((museums ?? []).map((m) => [m.id, m]));
  const today = new Date().toISOString().slice(0, 10);

  return rows.map((r): Notice => {
    const card = r.actor_id ? cardById.get(r.actor_id) : undefined;
    const name = card?.display_name?.trim();
    const base: Notice = {
      id: r.id,
      kind: r.type,
      at: r.created_at,
      unread: r.read_at === null,
      count: r.count,
      today: r.bucket === today,
      actor: name ? { name, avatarUrl: card?.avatar_url ?? null } : null,
      subject: null,
      museum: null,
      excerpt: null,
      waiting: false,
      href: null,
    };
    switch (r.type) {
      case "new_admire": {
        const title = r.target_id ? titleById.get(r.target_id) : undefined;
        return {
          ...base,
          subject: title?.trim() || "Untitled",
          href: r.target_id ? `/studio/artworks?edit=${r.target_id}` : null,
        };
      }
      case "new_guestbook": {
        const entry = r.target_id ? entryById.get(r.target_id) : undefined;
        return {
          ...base,
          actor: base.actor ?? (entry?.guest_name ? { name: entry.guest_name, avatarUrl: null } : null),
          excerpt: entry ? excerpt(entry.body) : null,
          waiting: entry?.is_pending ?? false,
          href: "/studio/guestbook",
        };
      }
      case "new_enquiry": {
        const enquiry = r.target_id ? enquiryById.get(r.target_id) : undefined;
        return {
          ...base,
          actor: enquiry ? { name: enquiry.name, avatarUrl: null } : base.actor,
          subject: enquiry?.artwork_title ?? null,
          excerpt: enquiry ? excerpt(enquiry.message) : null,
          href: "/studio/enquiries",
        };
      }
      case "new_room": {
        const room = r.target_id ? roomById.get(r.target_id) : undefined;
        const museum = room ? museumById.get(room.museum_id) : undefined;
        return {
          ...base,
          subject: room?.name ?? null,
          museum: museum?.name ?? null,
          // a room in a museum that has since closed can't be visited: no link
          href: museum ? `/m/${museum.slug}` : null,
        };
      }
      default:
        return base;
    }
  });
}

/** How many the member hasn't seen. */
export async function countUnread(supabase: Supabase, userId: string) {
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  return count ?? 0;
}

/** Marks as read everything up to the newest one the member was shown. */
export async function markRead(supabase: Supabase, userId: string, upTo: string) {
  return supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null)
    .lte("created_at", upTo);
}
