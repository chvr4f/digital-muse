import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];

/** The artwork fields the onboarding screens use. */
export const ARTWORK_COLUMNS =
  "id, image_url, thumb_url, image_width, image_height, title, year, medium, width_cm, height_cm, palette, tags" as const;

export type ArtworkItem = Pick<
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
  | "palette"
  | "tags"
>;

export type MuseumItem = Pick<
  Tables["museums"]["Row"],
  "id" | "name" | "slug" | "room_style" | "is_published" | "onboarding_step"
>;

export type RoomItem = Pick<Tables["rooms"]["Row"], "id" | "name" | "order_index" | "size">;

export type PlacementItem = Pick<Tables["placements"]["Row"], "id" | "room_id" | "artwork_id" | "wall_slot">;

/** Everything the wizard needs on arrival. */
export type OnboardingData = {
  userId: string;
  firstName: string | null;
  plan: Database["public"]["Enums"]["plan_tier"];
  artworkLimit: number | null;
  museum: MuseumItem | null;
  artworks: ArtworkItem[];
  rooms: RoomItem[];
  placements: PlacementItem[];
  /** This site's address, for the share link and QR code. */
  origin: string;
  /** AI suggestions are switched on (a provider and key are configured). */
  ai: boolean;
  /** What the welcome and last walls say about the artist (opening warns when it's missing). */
  profile: { bio: string | null; avatarUrl: string | null; contactEmail: string | null; website: string | null };
};
