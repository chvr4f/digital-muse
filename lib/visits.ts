import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { StayInput } from "@/lib/validation/stay";

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|curl|wget|python-requests/i;

/** What tells one visitor from another, as far as the server can see. */
type Visitor = {
  viewerId: string | null;
  cookieId: string | undefined;
  /** Shown inside another site: the network address asking (may be empty). Null for a visit of its own. */
  embeddedFrom: string | null;
  userAgent: string | null;
};

/** The same visitor in the same museum always hashes alike; across museums the hashes don't match up. */
function visitorHash(museumId: string, visitor: string, key: string) {
  return createHmac("sha256", key).update(`${museumId}:${visitor}`).digest("hex");
}

/**
 * A browser counts by its anonymous cookie, signed in or not, so signing in halfway through a
 * visit doesn't make a second visitor; the member's id is the fallback when the cookie is
 * missing. Null for bots and for visitors nothing can tell apart.
 */
function hashOf(museumId: string, { viewerId, cookieId, embeddedFrom, userAgent }: Visitor) {
  if (!userAgent || BOTS.test(userAgent)) return null;
  const visitor =
    embeddedFrom !== null
      ? `embed:${embeddedFrom}:${userAgent}`
      : cookieId
        ? `anon:${cookieId}`
        : viewerId
          ? `member:${viewerId}`
          : null;
  const key = process.env.SUPABASE_SECRET_KEY;
  return visitor && key ? visitorHash(museumId, visitor, key) : null;
}

/** The network address a request came from, as the proxy in front of us reports it. */
export function addressOf(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
}

/**
 * Counts a visit: once per visitor per museum per day (the database ignores
 * repeats). Owners, bots and link prefetches don't count. Never throws: a lost
 * count is better than a broken museum.
 */
export async function recordVisit(visit: Visitor & { museumId: string; ownerId: string; prefetch: boolean }) {
  try {
    if (visit.prefetch || (visit.viewerId && visit.viewerId === visit.ownerId)) return;
    const hash = hashOf(visit.museumId, visit);
    const admin = createAdminClient();
    if (!hash || !admin) return;
    const { error } = await admin.rpc("record_visit", { p_museum: visit.museumId, p_visitor: hash });
    if (error) console.error("[visits]", error.message);
  } catch (err) {
    console.error("[visits]", err);
  }
}

/**
 * Adds to a visit how long it lasted and where. The database keeps only what belongs to a
 * visit already counted, in rooms and pieces of that museum. Never throws either.
 */
export async function recordStay(visitor: Omit<Visitor, "viewerId">, stay: StayInput) {
  try {
    // signed-in visitors without the cookie aren't looked up for this: their visit just has no times
    const hash = hashOf(stay.museumId, { ...visitor, viewerId: null });
    const admin = createAdminClient();
    if (!hash || !admin) return;
    const { error } = await admin.rpc("record_stay", {
      p_museum: stay.museumId,
      p_visitor: hash,
      p_seconds: stay.seconds,
      // SQL takes null here; the generated types can't say so
      p_last_room: stay.lastRoom as string,
      p_reached_end: stay.reachedEnd,
      p_rooms: stay.rooms,
      p_pieces: stay.pieces,
    });
    if (error) console.error("[visits] stay", error.message);
  } catch (err) {
    console.error("[visits] stay", err);
  }
}
