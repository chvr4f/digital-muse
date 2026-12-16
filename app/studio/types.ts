import type { Database } from "@/lib/supabase/database.types";
import type { PlanSlug } from "@/lib/plans";

type Tables = Database["public"]["Tables"];

/** Every artwork field the studio shows or edits. */
export const STUDIO_ARTWORK_COLUMNS =
  "id, image_url, thumb_url, image_width, image_height, title, year, medium, width_cm, height_cm, story, tags, palette, price, for_sale, created_at" as const;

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
  | "created_at"
>;

export const ROOM_COLUMNS = "id, name, order_index, style" as const;
export type StudioRoom = Pick<Tables["rooms"]["Row"], "id" | "name" | "order_index" | "style">;

export type StudioPlacement = Pick<Tables["placements"]["Row"], "id" | "room_id" | "artwork_id" | "wall_slot">;

export type StudioMuseum = Pick<Tables["museums"]["Row"], "id" | "name" | "slug" | "room_style" | "is_published">;

/** Who is in the studio, on which plan, with what limits. */
export type StudioMember = {
  userId: string;
  email: string | null;
  displayName: string | null;
  plan: PlanSlug;
  artworkLimit: number | null;
  roomLimit: number | null;
};
