/**
 * Room curating that needs no AI: putting pieces in colour or date order and onto the
 * room's walls. Shared by the server (to propose a hang) and the room editor (to show it).
 */

export type CurateMode = "color" | "timeline" | "theme";

export const CURATE_MODES: { id: CurateMode; name: string; blurb: string }[] = [
  { id: "color", name: "By colour", blurb: "Walk the colour wheel, warm to cool, with the quiet neutrals last." },
  { id: "timeline", name: "As a timeline", blurb: "Earliest to latest, so visitors watch the work change." },
  { id: "theme", name: "By theme", blurb: "Related subjects and moods side by side. The curator reads the pieces." },
];

type Hsl = { h: number; s: number; l: number };

export function hexToHsl(hex: string): Hsl | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

const isChromatic = (c: Hsl) => c.s >= 0.18 && c.l > 0.12 && c.l < 0.9;

/** The colour a piece is sorted by: its most common colour that isn't grey, if one is near the top. */
function leadColour(palette: string[]): { chromatic: boolean; hsl: Hsl } | null {
  const colours = palette.map(hexToHsl).filter((c): c is Hsl => c !== null);
  if (colours.length === 0) return null;
  const chromatic = colours.slice(0, 3).find(isChromatic);
  return chromatic ? { chromatic: true, hsl: chromatic } : { chromatic: false, hsl: colours[0] };
}

/** Reds round to violets, then the neutrals from light to dark, then pieces with no colours. */
export function orderByColour<T extends { palette: string[] }>(items: T[]): T[] {
  // start just before red, so crimson and pink don't split across both ends
  const hueKey = (h: number) => (h + 20) % 360;
  return items
    .map((item, i) => ({ item, i, lead: leadColour(item.palette) }))
    .sort((a, b) => {
      const rank = (x: typeof a) => (x.lead === null ? 2 : x.lead.chromatic ? 0 : 1);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (a.lead && b.lead) {
        const diff = a.lead.chromatic ? hueKey(a.lead.hsl.h) - hueKey(b.lead.hsl.h) : b.lead.hsl.l - a.lead.hsl.l;
        if (Math.abs(diff) > 1e-6) return diff;
      }
      return a.i - b.i;
    })
    .map((x) => x.item);
}

/** Earliest year first; pieces without a year close the room. */
export function orderByYear<T extends { year: number | null }>(items: T[]): T[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      if (a.item.year === b.item.year) return a.i - b.i;
      if (a.item.year === null) return 1;
      if (b.item.year === null) return -1;
      return a.item.year - b.item.year;
    })
    .map((x) => x.item);
}

/** A plain word for a colour, so a writer can talk about it ("deep blue", "pale ochre"). */
export function colourName(hex: string): string | null {
  const c = hexToHsl(hex);
  if (!c) return null;
  if (c.l < 0.12) return "black";
  if (c.l > 0.92) return "white";
  if (c.s < 0.18) return c.l < 0.35 ? "charcoal grey" : c.l > 0.7 ? "pale grey" : "grey";
  const h = c.h;
  const name =
    h < 15 || h >= 345
      ? "red"
      : h < 40
        ? "orange"
        : h < 65
          ? "yellow"
          : h < 160
            ? "green"
            : h < 195
              ? "teal"
              : h < 255
                ? "blue"
                : h < 290
                  ? "violet"
                  : "pink";
  // dark orange and dark yellow are colours of their own, already dark
  if ((name === "orange" || name === "yellow") && c.l < 0.4) return name === "orange" ? "brown" : "ochre";
  if (c.l < 0.3) return `deep ${name}`;
  if (c.l > 0.75) return `pale ${name}`;
  return name;
}

/** Puts pieces, in the given order, onto the slots they already fill, in tour order. */
export function assignSlots(orderedIds: string[], slots: number[]): { artwork_id: string; wall_slot: number }[] {
  const tour = [...slots].sort((a, b) => a - b);
  return orderedIds.map((artwork_id, i) => ({ artwork_id, wall_slot: tour[i] }));
}
