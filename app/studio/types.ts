import type { Database } from "@/lib/supabase/database.types";
import type { PlanSlug } from "@/lib/plans";
import type { GuestbookEntry } from "@/components/museum/types";

type Tables = Database["public"]["Tables"];

/** Every artwork field the studio shows or edits. */
export const STUDIO_ARTWORK_COLUMNS =
  "id, image_url, thumb_url, image_width, image_height, title, year, medium, width_cm, height_cm, story, tags, palette, price, for_sale, sold_at, created_at, admire_count, is_hidden, audio_url, audio_seconds, transcript" as const;

export type StudioArtwork = Pick<
  Tables["artworks"]["Row"],
  | "id"
  | "image_url"
  | "thumb_url"
  | "image_width"
  | "image_height"
  | "title"
  | "year"
  | "medium"
  | "width_cm"
  | "height_cm"
  | "story"
  | "tags"
  | "palette"
  | "price"
  | "for_sale"
  | "sold_at"
  | "created_at"
  | "admire_count"
  | "is_hidden"
  | "audio_url"
  | "audio_seconds"
  | "transcript"
>;

/** How the artworks page can order the library (`?sort=`). */
export const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "admired", label: "Most admired" },
  { value: "title", label: "Title A–Z" },
] as const;
export type Sort = (typeof SORTS)[number]["value"];
export const isSort = (value: string): value is Sort => SORTS.some((s) => s.value === value);

/** What the filters over the library narrow it to (`?show=`). */
export const SHOWS = [
  { value: "all", label: "All" },
  { value: "unhung", label: "Not hung" },
  { value: "unlabelled", label: "Needs a title or size" },
  { value: "sale", label: "For sale" },
] as const;
export type Show = (typeof SHOWS)[number]["value"];
export const isShow = (value: string): value is Show => SHOWS.some((s) => s.value === value);

export const ROOM_COLUMNS = "id, name, order_index, style, size, intro, opens_on, closes_on, keep_after" as const;
export type StudioRoom = Pick<
  Tables["rooms"]["Row"],
  "id" | "name" | "order_index" | "style" | "size" | "intro" | "opens_on" | "closes_on" | "keep_after"
>;

export type StudioPlacement = Pick<Tables["placements"]["Row"], "id" | "room_id" | "artwork_id" | "wall_slot" | "note">;

export type StudioMuseum = Pick<
  Tables["museums"]["Row"],
  | "id"
  | "name"
  | "slug"
  | "room_style"
  | "is_published"
  | "is_hidden"
  | "currency"
  | "units"
  | "is_listed"
  | "guest_signatures"
>;

/** The artist's last seven days (UTC), oldest day first, and the week in all. */
export type WeekStats = {
  days: { day: string; visitors: number; admires: number; followers: number }[];
  visitors: number;
  admires: number;
  followers: number;
};

/** Who is in the studio, on which plan, with what limits. */
export type StudioMember = {
  userId: string;
  email: string | null;
  /** Signs in with a password, not only with Google. */
  hasPassword: boolean;
  displayName: string | null;
  plan: PlanSlug;
  artworkLimit: number | null;
  roomLimit: number | null;
};

/** A guestbook entry as the artist sees it: hidden ones too, and guests' entries waiting to be let in. */
export type StudioEntry = GuestbookEntry & { hidden: boolean; waiting: boolean };

export const ENQUIRY_COLUMNS = "id, artwork_id, artwork_title, user_id, name, email, message, status, created_at" as const;
/** Something a visitor wrote to the artist, about a piece or in general. */
export type StudioEnquiry = Pick<
  Tables["enquiries"]["Row"],
  "id" | "artwork_id" | "artwork_title" | "user_id" | "name" | "email" | "message" | "status" | "created_at"
>;
