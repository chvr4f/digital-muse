import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";
import { getCurrentUser, getProfile } from "@/lib/dal";
import { isPlaceholderName } from "@/lib/museumName";
import { roomMoment, todayUtc } from "@/lib/exhibition";
import { isCurrency } from "@/lib/money";
import { isRoomStyle, roomShape, type RoomStyle } from "@/lib/room";
import { isUnits } from "@/lib/units";
import { SLUG_PATTERN } from "@/lib/slug";
import { countVisibleEntries, visibleEntries } from "@/lib/guestbook";
import type { MuseumViewer, PublicGuestbook, PublicMuseum, PublicPiece, PublicRoom } from "@/components/museum/types";

const PIECE_COLUMNS =
  "id, image_url, thumb_url, image_width, image_height, title, year, medium, width_cm, height_cm, story, for_sale, price, sold_at, admire_count, is_hidden, audio_url, audio_seconds, transcript";

/**
 * A museum as visitors see it, in visiting order. Null when there's no such
 * museum or it's closed or hidden by the moderators; its owner still sees it, as
 * a preview. Row level security already hides those museums, and hidden pieces,
 * from everyone else; the checks here keep that true for the owner's own session.
 *
 * Visitors walk the rooms on show today. `only` opens a single room instead: a past
 * exhibition its artist kept, or, for the owner, any of their rooms.
 */
export const getPublicMuseum = cache(async (slug: string, only: string | null = null): Promise<PublicMuseum | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = await createClient();

  const museum = read(
    await supabase
      .from("museums")
      .select("id, owner_id, name, slug, room_style, is_published, is_hidden, follower_count, currency, units, guest_signatures")
      .eq("slug", slug)
      .maybeSingle(),
    "a museum",
  );
  if (!museum) return null;
  let preview = false;
  if (!museum.is_published || museum.is_hidden) {
    const viewer = await getCurrentUser();
    if (viewer?.id !== museum.owner_id) return null;
    preview = true;
  }

  const [profileAnswer, roomsAnswer] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, bio, avatar_url, plan, contact_email, website")
      .eq("id", museum.owner_id)
      .maybeSingle(),
    supabase
      .from("rooms")
      .select("id, name, style, size, intro, opens_on, closes_on, keep_after, first_hung_at")
      .eq("museum_id", museum.id)
      .order("order_index"),
  ]);
  const profile = read(profileAnswer, "a museum's artist");
  const today = todayUtc();
  const all = read(roomsAnswer, "a museum's rooms").map((r) => ({
    ...r,
    opensOn: r.opens_on,
    closesOn: r.closes_on,
    moment: roomMoment({ opensOn: r.opens_on, closesOn: r.closes_on }, today),
  }));
  let single = only ? (all.find((r) => r.id === only) ?? null) : null;
  if (single && (single.moment === "coming" || (single.moment === "past" && !single.keep_after))) {
    const viewer = await getCurrentUser();
    if (viewer?.id !== museum.owner_id) single = null;
  }
  const rooms = single ? [single] : all.filter((r) => r.moment === "now");
  const other = (r: (typeof all)[number]) => ({ id: r.id, name: r.name, opensOn: r.opensOn, closesOn: r.closesOn });
  const coming = all
    .filter((r) => r.moment === "coming")
    .sort((a, b) => a.opensOn!.localeCompare(b.opensOn!))
    .map(other);
  const past = all
    .filter((r) => r.moment === "past" && r.keep_after && r.first_hung_at !== null)
    .sort((a, b) => b.closesOn!.localeCompare(a.closesOn!))
    .map(other);

  const placements = rooms.length
    ? read(
        await supabase
          .from("placements")
          .select("room_id, artwork_id, wall_slot, note")
          .in(
            "room_id",
            rooms.map((r) => r.id),
          ),
        "what hangs in a museum",
      )
    : [];
  const artworkIds = [...new Set(placements.map((p) => p.artwork_id))];
  const artworks = artworkIds.length
    ? read(await supabase.from("artworks").select(PIECE_COLUMNS).in("id", artworkIds), "a museum's works")
    : [];

  // only Patron museums sell from their walls
  const sells = profile?.plan === "patron";
  const byId = new Map(artworks.map((a) => [a.id, a]));
  const museumStyle: RoomStyle = isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood";

  const visiting: PublicRoom[] = rooms.map((room) => ({
    id: room.id,
    name: room.name,
    style: isRoomStyle(room.style) ? room.style : museumStyle,
    size: roomShape(room.size).id,
    intro: room.intro,
    opensOn: room.opensOn,
    closesOn: room.closesOn,
    pieces: placements
      .filter((p) => p.room_id === room.id)
      .flatMap((p): PublicPiece[] => {
        const a = byId.get(p.artwork_id);
        if (!a || a.is_hidden) return [];
        const sold = a.sold_at !== null;
        const forSale = sells && a.for_sale && !sold;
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
            sold,
            audio: a.audio_url && a.audio_seconds ? { url: a.audio_url, seconds: a.audio_seconds, transcript: a.transcript } : null,
            admireCount: a.admire_count,
          },
        ];
      }),
  }));

  // rooms with nothing on the walls are skipped. With none left, the museum is between
  // exhibitions if it has others to speak of; a new museum shows its first room, empty
  const hung = visiting.filter((r) => r.pieces.length > 0);
  const between = !single && hung.length === 0 && coming.length + past.length > 0;
  const shown = hung.length || between ? hung : visiting.slice(0, 1);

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
    rooms:
      shown.length || between
        ? shown
        : [{ id: "empty", name, style: museumStyle, size: "gallery", intro: null, opensOn: null, closesOn: null, pieces: [] }],
    coming,
    past,
    only: single ? { moment: single.moment } : null,
    currency: isCurrency(museum.currency) ? museum.currency : "USD",
    units: isUnits(museum.units) ? museum.units : "cm",
    takesEnquiries: sells,
    guestsSign: museum.guest_signatures,
    followerCount: museum.follower_count,
    preview,
    hidden: museum.is_hidden,
  };
});

/** One work with the museum around it: on show now, or in a past exhibition the artist kept. */
export const getPublicPiece = cache(async (slug: string, id: string) => {
  const find = (museum: PublicMuseum | null) => {
    for (const room of museum?.rooms ?? []) {
      const piece = room.pieces.find((p) => p.id === id);
      if (museum && piece) return { museum, room, piece };
    }
    return null;
  };
  const museum = await getPublicMuseum(slug);
  const here = find(museum);
  if (here || !museum?.past.length) return here;
  const supabase = await createClient();
  const hung = read(
    await supabase
      .from("placements")
      .select("room_id")
      .eq("artwork_id", id)
      .in(
        "room_id",
        museum.past.map((r) => r.id),
      )
      .limit(1)
      .maybeSingle(),
    "where a work hung",
  );
  return hung ? find(await getPublicMuseum(slug, hung.room_id)) : null;
});

/** Where a museum's old address leads now, or null. */
export const getCurrentAddress = cache(async (slug: string): Promise<string | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const supabase = await createClient();
  return read(await supabase.rpc("current_address", { old_slug: slug }), "a museum's address") ?? null;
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
