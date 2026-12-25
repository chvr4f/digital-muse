import "server-only";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";
import { listNotifications } from "@/lib/notifications";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** An artist the member follows; their museum when it's open (closed ones can't be visited). */
export type FollowedMuseum = {
  artistId: string;
  artist: string | null;
  avatarUrl: string | null;
  museum: { name: string; slug: string; followers: number } | null;
};

/** A piece the member admires, where it hangs. */
export type AdmiredPiece = {
  id: string;
  title: string;
  thumbUrl: string;
  museum: { name: string; slug: string };
};

/** Admired pieces shown on /me. */
export const ADMIRED_SHOWN = 48;

async function getFollowing(supabase: Supabase, userId: string): Promise<FollowedMuseum[]> {
  const follows = read(
    await supabase
      .from("follows")
      .select("artist_id")
      .eq("follower_id", userId)
      .order("created_at", { ascending: false })
      .limit(100),
    "whom a member follows",
  );
  const ids = follows.map((f) => f.artist_id);
  if (!ids.length) return [];
  const [museums, { data: cards }] = await Promise.all([
    supabase.from("museums").select("owner_id, name, slug, follower_count").in("owner_id", ids),
    supabase.rpc("member_cards", { ids }),
  ]);
  const museumOf = new Map(read(museums, "followed museums").map((m) => [m.owner_id, m]));
  const cardOf = new Map((cards ?? []).map((c) => [c.id, c]));
  return ids.map((id) => {
    const m = museumOf.get(id);
    const card = cardOf.get(id);
    return {
      artistId: id,
      artist: card?.display_name?.trim() || null,
      avatarUrl: card?.avatar_url ?? null,
      museum: m ? { name: m.name, slug: m.slug, followers: m.follower_count } : null,
    };
  });
}

/** What the member admires, newest first: only pieces still on an open wall (the others can't be visited). */
async function getAdmired(supabase: Supabase, userId: string) {
  const [admires, { count }] = await Promise.all([
    supabase
      .from("admires")
      .select("artwork_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(ADMIRED_SHOWN),
    supabase.from("admires").select("artwork_id", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  const ids = read(admires, "what a member admires").map((a) => a.artwork_id);
  if (!ids.length) return { pieces: [] as AdmiredPiece[], total: count ?? 0 };
  const artworks = read(
    await supabase.from("artworks").select("id, title, thumb_url, image_url, owner_id").in("id", ids),
    "admired works",
  );
  const owners = [...new Set(artworks.map((a) => a.owner_id))];
  const museums = owners.length
    ? read(await supabase.from("museums").select("owner_id, name, slug").in("owner_id", owners), "admired works' museums")
    : [];
  const artOf = new Map(artworks.map((a) => [a.id, a]));
  const museumOf = new Map(museums.map((m) => [m.owner_id, m]));
  const pieces = ids.flatMap((id): AdmiredPiece[] => {
    const a = artOf.get(id);
    const m = a ? museumOf.get(a.owner_id) : undefined;
    if (!a || !m) return [];
    return [
      {
        id: a.id,
        title: a.title?.trim() || "Untitled",
        thumbUrl: a.thumb_url ?? a.image_url,
        museum: { name: m.name, slug: m.slug },
      },
    ];
  });
  return { pieces, total: count ?? 0 };
}

/** Everything /me shows besides the account: notifications, follows, admires. */
export async function getMyActivity(userId: string) {
  const supabase = await createClient();
  const [notices, following, admired] = await Promise.all([
    listNotifications(supabase, userId),
    getFollowing(supabase, userId),
    getAdmired(supabase, userId),
  ]);
  return { notices, following, admired };
}

/** What the member keeps from other museums, for the Studio's Following page. */
export async function getKept(userId: string) {
  const supabase = await createClient();
  const [following, admired] = await Promise.all([getFollowing(supabase, userId), getAdmired(supabase, userId)]);
  return { following, admired };
}
