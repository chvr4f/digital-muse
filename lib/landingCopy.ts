import { SECTIONS, sectionIndex, type SectionId } from "./sections";

/**
 * The landing page's words, shared by the 3D walk (Overlay) and the plain page
 * shown without WebGL (Fallback), so the two can't drift apart. Only say what
 * the product does today; anything still coming is said to be coming.
 */
type Copy = {
  /** The small line above the heading. */
  label: string;
  /** The heading, a line each. */
  title: string[];
  /** Index of the title line set in italics. */
  italic?: number;
  body?: string;
};

const COPY: Record<SectionId, Omit<Copy, "label"> & { label?: string }> = {
  welcome: {
    label: "For artists, studios and estates",
    title: ["Build the museum", "your work deserves."],
    italic: 1,
    body: "Upload your work and hang it in a 3D museum of your own. Share one link, and visitors walk through and look closer.",
  },
  space: {
    title: ["Architecture for the digital age."],
    body: "Every Muse museum is a real place: light, stone and silence, rendered for the browser. Choose from four rooms, from classic wood to a white cube.",
  },
  exhibitions: {
    title: ["Every collection deserves a wing of its own."],
    body: "Hang your pieces wall by wall and set the order of the walk. Decide what a visitor sees first, and what they discover last, the way a curator would.",
  },
  work: {
    title: ["Closer than any gallery allows."],
    body: "Every piece opens large, beside a wall label with its title, its medium and the story behind it.",
  },
  curator: {
    title: ["An AI that hangs your show."],
    body: "Muse suggests a label for each upload, then hangs the room by colour, theme or year, with a short note beside every piece. You keep the last word.",
  },
  store: {
    title: ["From admiration to acquisition."],
    body: "Patron museums put a price on the wall label, and buyers write straight to the artist. Checkout inside the museum is on its way.",
  },
  membership: { title: ["Choose your wing."] },
  doors: {
    title: ["Your visitors don’t", "scroll a feed.", "They walk your halls."],
    italic: 2,
  },
};

/** A room goes by its own name; the hero says who the place is for. */
export function sectionCopy(id: SectionId): Copy {
  return { ...COPY[id], label: COPY[id].label ?? SECTIONS[sectionIndex(id)].label };
}

/** Where the two calls to action lead, worded the same wherever they appear. */
export const CTA = { start: "Start your museum", demo: "Walk the demo", curator: "Talk to a person" };
