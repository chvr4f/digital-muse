import type { Recording } from "@/components/ui/AudioGuide";
import type { RoomSize, RoomStyle } from "@/lib/room";
import type { Currency } from "@/lib/money";
import type { Units } from "@/lib/units";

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
  /** Sold: it stays on the wall with a red dot, as in a gallery. */
  sold: boolean;
  /** The artist's own recording about it. */
  audio?: Recording | null;
  /** How many members admire it (kept by the database). */
  admireCount: number;
};

export type PublicRoom = {
  id: string;
  name: string;
  style: RoomStyle;
  size: RoomSize;
  /** The wall text by the door, in the artist's words. */
  intro: string | null;
  opensOn: string | null;
  closesOn: string | null;
  pieces: PublicPiece[];
};

/** An exhibition visitors can't walk just now: one that opens later, or one that has closed and was kept. */
export type OtherShow = { id: string; name: string; opensOn: string | null; closesOn: string | null };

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
  /** The rooms on show, in visiting order; none between exhibitions. */
  rooms: PublicRoom[];
  /** Exhibitions that open later (name and date only) and past ones that can still be walked. */
  coming: OtherShow[];
  past: OtherShow[];
  /** Set when the visit is to one room on its own: a past exhibition, or the owner looking at one that isn't open. */
  only: { moment: "coming" | "now" | "past" } | null;
  currency: Currency;
  units: Units;
  /** The artist sells and answers enquiries from here (Patron): visitors write through the museum. */
  takesEnquiries: boolean;
  /** Visitors without an account may sign the guestbook (the artist lets each entry in). */
  guestsSign: boolean;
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
  /** A guest who signed without an account has a name but no id. */
  author: { id: string | null; name: string; avatarUrl: string | null };
};

/** Entries newest first; `more` when older ones are left to load. */
export type GuestbookPage = { entries: GuestbookEntry[]; more: boolean };

/** The guestbook on the last wall: the first page and how many have signed. */
export type PublicGuestbook = GuestbookPage & { total: number };
