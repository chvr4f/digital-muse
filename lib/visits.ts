import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|curl|wget|python-requests/i;

/** The same visitor in the same museum always hashes alike; across museums the hashes don't match up. */
function visitorHash(museumId: string, visitor: string, key: string) {
  return createHmac("sha256", key).update(`${museumId}:${visitor}`).digest("hex");
}

/**
 * Counts a visit: once per visitor per museum per day (the database ignores
 * repeats). A browser counts by its anonymous cookie, signed in or not, so
 * signing in halfway through a visit doesn't make a second visitor; the member's
 * id is the fallback when the cookie is missing. Owners, bots and link prefetches
 * don't count. Never throws: a lost count is better than a broken museum.
 */
export async function recordVisit(visit: {
  museumId: string;
  ownerId: string;
  viewerId: string | null;
  cookieId: string | undefined;
  userAgent: string | null;
  prefetch: boolean;
}) {
  try {
    if (visit.prefetch || !visit.userAgent || BOTS.test(visit.userAgent)) return;
    if (visit.viewerId && visit.viewerId === visit.ownerId) return;
    const visitor = visit.cookieId ? `anon:${visit.cookieId}` : visit.viewerId ? `member:${visit.viewerId}` : null;
    const key = process.env.SUPABASE_SECRET_KEY;
    const admin = createAdminClient();
    if (!visitor || !key || !admin) return;
    const { error } = await admin.rpc("record_visit", {
      p_museum: visit.museumId,
      p_visitor: visitorHash(visit.museumId, visitor, key),
    });
    if (error) console.error("[visits]", error.message);
  } catch (err) {
    console.error("[visits]", err);
  }
}
