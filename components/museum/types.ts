import type { RoomStyle } from "@/lib/room";

/** A piece as visitors see it: on a wall, with its wall text. */
export type PublicPiece = {
  id: string;
  url: string;
  thumbUrl: string | null;
  /** width ÷ height of the image */
  aspect: number;
  slot: number;
  widthCm: number | null;
  heightCm: number | null;
  title: string | null;
  year: number | null;
  /** Who made it and when, for a piece that isn't by the museum's artist (the demo's works). */
  credit?: string;
  medium: string | null;
  story: string | null;
  /** The curator's note for this piece in this room (written with the AI curator, kept by the artist). */
  note: string | null;
  /** Only set when the artist sells from their museum (Patron) and the piece is for sale. */
  forSale: boolean;
  price: number | null;
  /** How many members admire it (kept by the database). */
  admireCount: number;
};

export type PublicRoom = { id: string; name: string; style: RoomStyle; pieces: PublicPiece[] };

/** Everything the public museum needs, in visiting order. */
export type PublicMuseum = {
  id: string;
  /** The artist's member id (follows point at it). */
  artistId: string;
  name: string;
  slug: string;
  style: RoomStyle;
  artist: {
    name: string;
    bio: string | null;
    avatarUrl: string | null;
    email: string | null;
    website: string | null;
  };
  rooms: PublicRoom[];
  /** How many members follow the artist (kept by the database). */
  followerCount: number;
  /** The owner looking at their own closed (or hidden) museum. */
  preview: boolean;
  /** Hidden by the moderators after a report: only its owner can open it. */
  hidden: boolean;
  /** The sample museum at /demo: nobody's account, so nothing to admire, follow, sign or report. */
  demo?: boolean;
};

/** Who is looking, when signed in. Null for visitors without an account. */
export type MuseumViewer = {
  id: string;
  name: string;
  /** The artist looking at their own museum. */
  isOwner: boolean;
  /** The pieces in this museum they admire. */
  admired: string[];
  /** Whether they follow the artist. */
  following: boolean;
};

/** A guestbook signature as visitors see it (plain text; the author's name and picture only). */
export type GuestbookEntry = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; avatarUrl: string | null };
};

/** Entries newest first; `more` when older ones are left to load. */
export type GuestbookPage = { entries: GuestbookEntry[]; more: boolean };

/** The guestbook on the last wall: the first page and how many have signed. */
export type PublicGuestbook = GuestbookPage & { total: number };
