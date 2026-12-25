/**
 * The one thing worth doing next, for the top of Studio home. The first that applies wins:
 * people waiting for an answer, then the walls, then telling someone about it.
 */
import { daysUntil, roomMoment } from "./exhibition";
import { needsTitle } from "./readiness";
import { roomShape } from "./room";

export type NextStep = { title: string; detail: string; href: string; cta: string };

type Room = { id: string; name: string; size: string; opens_on: string | null; closes_on: string | null };
type Piece = { id: string; title: string | null; is_hidden: boolean };

export type NextStepInput = {
  published: boolean;
  listed: boolean;
  newEnquiries: number;
  waitingEntries: number;
  artworks: Piece[];
  rooms: Room[];
  placements: { room_id: string; artwork_id: string }[];
  /** Unique visitors over the last seven days; null when they couldn't be counted. */
  visitors: number | null;
};

/** The first room on show (or still to open) that has places free, and how many. Null when every place is taken. */
export function firstFree<R extends Room>(rooms: R[], placements: { room_id: string }[], today?: string) {
  for (const room of rooms) {
    if (roomMoment({ opensOn: room.opens_on, closesOn: room.closes_on }, today) === "past") continue;
    const places = roomShape(room.size).slots.length - placements.filter((p) => p.room_id === room.id).length;
    if (places > 0) return { room, places };
  }
  return null;
}

const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function nextStep(input: NextStepInput, today?: string): NextStep | null {
  const { artworks, rooms, placements } = input;
  if (input.newEnquiries) {
    return {
      title: `${s(input.newEnquiries, "enquiry", "enquiries")} to answer`,
      detail: "Someone stood in front of your work and wrote to you.",
      href: "/studio/enquiries",
      cta: "Read them",
    };
  }
  if (input.waitingEntries) {
    return {
      title: `${s(input.waitingEntries, "guest", "guests")} signed your guestbook`,
      detail: "Guests' words wait for you before they go on the wall.",
      href: "/studio/guestbook",
      cta: "Let them in",
    };
  }
  if (!artworks.length) {
    return {
      title: "Upload your first piece",
      detail: "Your walls are empty. Drop images in and they hang at their real size.",
      href: "/studio/artworks?upload=1",
      cta: "Upload",
    };
  }

  const open = rooms.filter((r) => roomMoment({ opensOn: r.opens_on, closesOn: r.closes_on }, today) !== "past");
  const closing = open
    .filter((r) => r.closes_on && daysUntil(r.closes_on, today) <= 14)
    .sort((a, b) => a.closes_on!.localeCompare(b.closes_on!))[0];
  if (closing && open.length === 1) {
    const days = daysUntil(closing.closes_on!, today);
    return {
      title: `${closing.name} closes ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`,
      detail: "Nothing opens after it. Give it more time, or prepare the next show.",
      href: `/studio/rooms/${closing.id}`,
      cta: "Open the room",
    };
  }

  const hung = new Set(placements.map((p) => p.artwork_id));
  const unnamed = artworks.filter((a) => hung.has(a.id) && needsTitle(a.title)).length;
  if (unnamed) {
    return {
      title: `${s(unnamed, "piece on the walls has", "pieces on the walls have")} no title`,
      detail: "Visitors read the label first. It takes a minute.",
      href: "/studio/artworks?label=1",
      cta: "Label them",
    };
  }

  const waiting = artworks.filter((a) => !hung.has(a.id) && !a.is_hidden).length;
  if (waiting) {
    const free = firstFree(rooms, placements, today);
    if (free) {
      return {
        title: `Hang ${Math.min(waiting, free.places)} more in ${free.room.name}`,
        detail: `${s(waiting, "piece waits", "pieces wait")} in your library, and the room has ${s(free.places, "place", "places")} free.`,
        href: `/studio/rooms/${free.room.id}`,
        cta: "Hang them",
      };
    }
  }

  if (input.published && input.visitors === 0) {
    return {
      title: "Tell someone it's open",
      detail: input.listed
        ? "Nobody has walked in this week. The share kit has your link, a QR code and a poster to print."
        : "Nobody has walked in this week. Send your link, print a poster, or list the museum on Muse so new people find it.",
      href: "/studio/share",
      cta: "Share it",
    };
  }
  return null;
}
