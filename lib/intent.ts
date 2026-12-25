/**
 * What a signed-out visitor was about to do in a museum when the members' card
 * opened. It travels in the return URL (`?intent=admire:<id>`) through signing
 * in, Google or the confirmation email, and the museum finishes it on return.
 *
 * Opening the guestbook's form (`?intent=guestbook`), a piece (`?intent=piece:<id>`,
 * the links on /me) or the report form for a piece or the museum (`report:<id>`,
 * `report-museum`: nothing is sent until the visitor sends it) writes nothing, so
 * the URL is enough. Admiring and following do write, and there the URL alone
 * never acts: a link someone sends you can't make you admire a piece or follow an
 * artist. The browser keeps a note of what was asked (`rememberIntent`), and only
 * an intent that matches the note is carried out (`takeIntent`); on another device
 * the museum just opens the piece.
 */

export type MuseumIntent =
  | { kind: "admire"; artworkId: string }
  | { kind: "piece"; artworkId: string }
  | { kind: "follow" }
  | { kind: "guestbook" }
  | { kind: "report"; artworkId: string }
  | { kind: "report-museum" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTE = "muse:intent";
/** Long enough to find the confirmation email and come back. */
const NOTE_TTL_MS = 24 * 60 * 60 * 1000;

export function intentParam(intent: MuseumIntent) {
  return intent.kind === "admire" || intent.kind === "piece" || intent.kind === "report"
    ? `${intent.kind}:${intent.artworkId}`
    : intent.kind;
}

export function parseIntent(value: unknown): MuseumIntent | null {
  if (typeof value !== "string") return null;
  if (value === "guestbook" || value === "follow" || value === "report-museum") return { kind: value };
  const [kind, id] = value.split(":");
  if ((kind === "admire" || kind === "piece" || kind === "report") && id && UUID.test(id)) {
    return { kind, artworkId: id.toLowerCase() };
  }
  return null;
}

/** Where to come back to after signing in, carrying the intent (`show`: the single exhibition being visited, if any). */
export function returnPath(slug: string, intent: MuseumIntent, show?: string | null) {
  return `/m/${slug}?${show ? `show=${show}&` : ""}intent=${encodeURIComponent(intentParam(intent))}`;
}

/** Note in this browser that the visitor asked for this (before they sign in). */
export function rememberIntent(slug: string, intent: MuseumIntent) {
  try {
    localStorage.setItem(NOTE, JSON.stringify({ slug, intent: intentParam(intent), at: Date.now() }));
  } catch {
    // private mode or storage off: the piece still opens on return, unadmired
  }
}

/** Whether this browser asked for the intent (recently); the note is used up either way. */
export function takeIntent(slug: string, intent: MuseumIntent) {
  try {
    const raw = localStorage.getItem(NOTE);
    localStorage.removeItem(NOTE);
    if (!raw) return false;
    const note = JSON.parse(raw) as { slug?: unknown; intent?: unknown; at?: unknown };
    return (
      note.slug === slug &&
      note.intent === intentParam(intent) &&
      typeof note.at === "number" &&
      Date.now() - note.at < NOTE_TTL_MS
    );
  } catch {
    return false;
  }
}
