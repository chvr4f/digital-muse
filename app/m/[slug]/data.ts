import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, getProfile } from "@/lib/dal";
import { isPlaceholderName } from "@/lib/museumName";
import { isRoomStyle, type RoomStyle } from "@/lib/room";
import { SLUG_PATTERN } from "@/lib/slug";
import { countVisibleEntries, visibleEntries } from "@/lib/guestbook";
import type { MuseumViewer, PublicGuestbook, PublicMuseum, PublicPiece, PublicRoom } from "@/components/museum/types";

const PIECE_COLUMNS =
  "id, image_url, thumb_url, image_width, image_height, title, year, medium, width_cm, height_cm, story, for_sale, price, admire_count, is_hidden";

/**
 * A museum as visitors see it, in visiting order. Null when there's no such
 * museum or it's closed or hidden by the moderators; its owner still sees it, as
 * a preview. Row level security already hides those museums, and hidden pieces,
 * from everyone else; the checks here keep that true for the owner's own session.
 */
export const getPublicMuseum = cache(async (slug: string): Promise<PublicMuseum | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = await createClient();

  const { data: museum } = await supabase
    .from("museums")
    .select("id, owner_id, name, slug, room_style, is_published, is_hidden, follower_count")
    .eq("slug", slug)
    .maybeSingle();
  if (!museum) return null;
  let preview = false;
  if (!museum.is_published || museum.is_hidden) {
    const viewer = await getCurrentUser();
    if (viewer?.id !== museum.owner_id) return null;
    preview = true;
  }

  const [{ data: profile }, { data: roomRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, bio, avatar_url, plan, contact_email, website")
      .eq("id", museum.owner_id)
      .maybeSingle(),
    supabase.from("rooms").select("id, name, style").eq("museum_id", museum.id).order("order_index"),
  ]);
  const rooms = roomRows ?? [];

  const { data: placements } = rooms.length
    ? await supabase
        .from("placements")
        .select("room_id, artwork_id, wall_slot, note")
        .in(
          "room_id",
          rooms.map((r) => r.id),
        )
    : { data: [] };
  const artworkIds = [...new Set((placements ?? []).map((p) => p.artwork_id))];
  const { data: artworks } = artworkIds.length
    ? await supabase.from("artworks").select(PIECE_COLUMNS).in("id", artworkIds)
    : { data: [] };

  // only Patron museums sell from their walls
  const sells = profile?.plan === "patron";
  const byId = new Map((artworks ?? []).map((a) => [a.id, a]));
  const museumStyle: RoomStyle = isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood";

  const visiting: PublicRoom[] = rooms.map((room) => ({
    id: room.id,
    name: room.name,
    style: isRoomStyle(room.style) ? room.style : museumStyle,
    pieces: (placements ?? [])
      .filter((p) => p.room_id === room.id)
      .flatMap((p): PublicPiece[] => {
        const a = byId.get(p.artwork_id);
        if (!a || a.is_hidden) return [];
        const forSale = sells && a.for_sale;
        return [
          {
            id: a.id,
            url: a.image_url,
            thumbUrl: a.thumb_url,
            aspect: (a.image_width ?? 1) / (a.image_height ?? 1),
            slot: p.wall_slot,
            widthCm: a.width_cm,
            heightCm: a.height_cm,
            title: a.title,
            year: a.year,
            medium: a.medium,
            story: a.story,
            note: p.note,
            forSale,
            price: forSale ? a.price : null,
            admireCount: a.admire_count,
          },
        ];
      }),
  }));

  // rooms with nothing on the walls are skipped, unless every room is empty
  const hung = visiting.filter((r) => r.pieces.length > 0);
  const shown = hung.length ? hung : visiting.slice(0, 1);

  const artistName = profile?.display_name?.trim() || museum.name;
  // a stand-in name ("test", "unk's") never goes over the door: visitors see the artist's name until there's a real one
  const name = isPlaceholderName(museum.name) ? artistName : museum.name;

  return {
    id: museum.id,
    artistId: museum.owner_id,
    name,
    slug: museum.slug,
    style: museumStyle,
    artist: {
      name: artistName,
      bio: profile?.bio?.trim() || null,
      avatarUrl: profile?.avatar_url ?? null,
      email: profile?.contact_email ?? null,
      website: profile?.website ?? null,
    },
    rooms: shown.length ? shown : [{ id: "empty", name, style: museumStyle, pieces: [] }],
    followerCount: museum.follower_count,
    preview,
    hidden: museum.is_hidden,
  };
});

/** The signed-in visitor, if any, as the museum shows them. */
export async function getViewer(museum: PublicMuseum): Promise<MuseumViewer | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const pieceIds = museum.rooms.flatMap((r) => r.pieces.map((p) => p.id));
  const supabase = await createClient();
  const [profile, { data: admires }, { data: follow }] = await Promise.all([
    getProfile(user.id),
    pieceIds.length
      ? supabase.from("admires").select("artwork_id").eq("user_id", user.id).in("artwork_id", pieceIds)
      : Promise.resolve({ data: [] as { artwork_id: string }[] }),
    supabase
      .from("follows")
      .select("artist_id")
      .eq("follower_id", user.id)
      .eq("artist_id", museum.artistId)
      .maybeSingle(),
  ]);
  const name = profile?.display_name?.trim() || user.email?.split("@")[0] || "Member";
  return {
    id: user.id,
    name,
    isOwner: user.id === museum.artistId,
    admired: (admires ?? []).map((a) => a.artwork_id),
    following: Boolean(follow),
  };
}

/** The guestbook on the last wall: its newest visible entries and how many have signed. */
export async function getGuestbook(museum: PublicMuseum): Promise<PublicGuestbook> {
  const supabase = await createClient();
  const [page, total] = await Promise.all([visibleEntries(supabase, museum.id), countVisibleEntries(supabase, museum.id)]);
  return { ...page, total };
}
