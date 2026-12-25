import { z } from "zod";

/**
 * What the Studio's Visitors page says about a stretch of days: the numbers visitor_report()
 * counts in the database, put into words and columns here.
 */

const count = z.number().int().min(0);
export const reportSchema = z.object({
  days: z.array(z.object({ day: z.string(), visitors: count })).min(1),
  /** Different visitors in all; `returning` of them came on more than one day. */
  visitors: count,
  returning: count,
  /** Different visitors in as many days before; null when the museum is too young to compare. */
  before: count.nullable(),
  /** Visits long enough to have said how they went; everything below is about these. */
  timed: count,
  seconds: z.number().nullable(),
  atTheDoor: count,
  reachedEnd: count,
  rooms: z.array(z.object({ id: z.string(), visits: count, seconds: z.number(), left: count })),
  pieces: z.array(z.object({ id: z.string(), visits: count, seconds: z.number() })),
});
export type VisitorReport = z.infer<typeof reportSchema>;

/** The stretches the page offers. */
export const SPANS = [
  { days: 7, label: "7 days" },
  { days: 28, label: "28 days" },
  { days: 90, label: "90 days" },
] as const;
export const DEFAULT_SPAN = 28;
/** The stretch a `?days=` asks for. */
export const parseSpan = (value: unknown) => SPANS.find((s) => String(s.days) === value)?.days ?? DEFAULT_SPAN;

/** "45 s", "3 min 20 s", "12 min", "1 h 5 min"; a number never parts from its unit at the end of a line. */
export function duration(seconds: number) {
  const parts = (...all: [number, string][]) =>
    all
      .filter(([n], i) => n || i === 0)
      .map(([n, unit]) => `${n}\u00a0${unit}`)
      .join(" ");
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return parts([s, "s"]);
  if (s < 600) return parts([Math.floor(s / 60), "min"], [s % 60, "s"]);
  const minutes = Math.round(s / 60);
  if (minutes < 60) return parts([minutes, "min"]);
  return parts([Math.floor(minutes / 60), "h"], [minutes % 60, "min"]);
}

/** Whole per cent of a part, never "100%" for almost all nor "0%" for a few. */
export function share(part: number, whole: number) {
  if (!whole || !part) return 0;
  if (part >= whole) return 100;
  return Math.min(99, Math.max(1, Math.round((part / whole) * 100)));
}

const people = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "person" : "people"}`;

/** Against the stretch before, in words; null when there is nothing fair to compare with. */
export function changeLine(now: number, before: number | null, days: number) {
  if (before === null) return null;
  const than = `the ${days} days before`;
  if (now === before) return `as many as ${than}`;
  return `${Math.abs(now - before).toLocaleString("en-GB")} ${now > before ? "more" : "fewer"} than ${than}`;
}

/** Few visits say little: the page names a piece or a place only once this many visits speak for it. */
const ENOUGH = 3;

/** The piece that holds people longest, once enough of them stood in front of it. */
export function heldLongest(report: VisitorReport) {
  return report.pieces
    .filter((p) => p.visits >= ENOUGH)
    .reduce<VisitorReport["pieces"][number] | null>((best, p) => (!best || p.seconds > best.seconds ? p : best), null);
}

/** Where most of those who turned back did so: a room's id, "door", or null when it isn't clear. */
export function turnedBack(report: VisitorReport): string | null {
  const places = [{ id: "door", left: report.atTheDoor }, ...report.rooms].sort((a, b) => b.left - a.left);
  const [first, second] = places;
  return first.left >= ENOUGH && first.left > (second?.left ?? 0) ? first.id : null;
}

/** The stretch in a few plain sentences. Names are looked up by id; an id without one is left out. */
export function inWords(report: VisitorReport, days: number, names: { rooms: Map<string, string>; pieces: Map<string, string> }) {
  const change = changeLine(report.visitors, report.before, days);
  const out = [`${people(report.visitors)} walked through in the last ${days} days${change ? `, ${change}` : ""}.`];
  if (report.timed && report.seconds !== null) {
    out.push(`A typical visit lasts ${duration(report.seconds)}.`);
    const held = heldLongest(report);
    const title = held && names.pieces.get(held.id);
    if (held && title) out.push(`“${title}” holds people longest: ${duration(held.seconds)}, typically.`);
    const back = turnedBack(report);
    const room = back && names.rooms.get(back);
    if (back === "door") out.push("Most of those who don’t reach the last wall stop at the first door.");
    else if (room) out.push(`Most of those who don’t reach the last wall leave from ${room}.`);
  }
  return out;
}

const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export type Column = { key: string; label: string; name: string; value: number };

/** The chart's columns: a day each, or for longer stretches a week each (counting back from today, so no week is cut short but the first). */
export function columns(days: VisitorReport["days"]): Column[] {
  if (days.length <= 31) {
    return days.map((d) => ({ key: d.day, label: short.format(at(d.day)), name: long.format(at(d.day)), value: d.visitors }));
  }
  const weeks: Column[] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end);
    const [from, to] = [week[0].day, week[week.length - 1].day];
    weeks.unshift({
      key: from,
      label: short.format(at(from)),
      name: `${short.format(at(from))} – ${short.format(at(to))}`,
      value: week.reduce((n, d) => n + d.visitors, 0),
    });
  }
  // a stump of a week at the start would look like a quiet one
  if (days.length % 7 && weeks.length > 1) weeks.shift();
  return weeks;
}

/** A round top for the scale, and the step between its lines: at most four lines, never a fraction of a visitor. */
export function scale(max: number) {
  const least = Math.max(1, max) / 4;
  const power = 10 ** Math.floor(Math.log10(least));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => n >= least)!);
  const top = Math.ceil(Math.max(1, max) / step) * step;
  return { top, lines: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
}
