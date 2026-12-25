import { after } from "next/server";
import { VISITOR_COOKIE } from "@/lib/visitor";
import { addressOf, recordStay } from "@/lib/visits";
import { staySchema } from "@/lib/validation/stay";
import type { NextRequest } from "next/server";

/** Room for every room and piece the schema allows, and nothing like a flood. */
const MOST_BYTES = 40_000;

/**
 * A visitor's browser saying how long they stayed, as they look away (navigator.sendBeacon,
 * which can't call a Server Action). It lives under /m because the anonymous visitor cookie
 * does. The browser never waits for the answer, so there isn't one worth reading.
 */
export async function POST(request: NextRequest) {
  const done = new Response(null, { status: 204 });
  // browsers say where a request comes from: only our own pages have a walk to report
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return done;
  const body = await request.text().catch(() => "");
  if (!body || body.length > MOST_BYTES) return done;
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return done;
  }
  const parsed = staySchema.safeParse(json);
  if (!parsed.success) return done;

  const visitor = {
    cookieId: request.cookies.get(VISITOR_COOKIE)?.value,
    embeddedFrom: parsed.data.embedded ? addressOf(request.headers) : null,
    userAgent: request.headers.get("user-agent"),
  };
  after(() => recordStay(visitor, parsed.data));
  return done;
}
