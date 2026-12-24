/**
 * What a museum needs before visitors meet it at its best: the "Before the doors
 * open" checklist on Studio home, and the list in the warning shown when an
 * unfinished museum is opened. It warns; it never stops anyone opening.
 */
import { looksGenerated } from "./museumName";

/** Fewer works than this and a room reads as empty. */
export const MIN_WORKS = 6;

export type ReadinessInput = {
  museumName: string;
  bio: string | null;
  avatarUrl: string | null;
  contactEmail: string | null;
  website: string | null;
  /** Every piece in the collection. */
  artworkCount: number;
  /** The pieces on the walls, each once. */
  hung: { title: string | null; width_cm: number | null; height_cm: number | null }[];
  /** Where "Hang more" goes. */
  firstRoomId: string | null;
};

export type ReadinessId = "name" | "about" | "labels" | "works" | "contact";

export type ReadinessItem = {
  id: ReadinessId;
  done: boolean;
  /** The step, as the checklist names it. */
  title: string;
  /** Why it matters, or what's left. */
  detail: string;
  /** What visitors meet while it isn't done (the opening warning lists these). */
  gap: string;
  href: string;
  cta: string;
};

export type Readiness = { items: ReadinessItem[]; done: number; total: number; gaps: string[] };

/**
 * A title that is still the file's name: "001-forest-city", "IMG_2041",
 * "waterfall.jpg", "forest_city". One hyphen alone ("Self-portrait") is a title.
 */
export function looksLikeFileName(title: string) {
  const t = title.trim();
  return (
    /\.(jpe?g|png|webp|heic|heif|avif|gif|tiff?|bmp)$/i.test(t) ||
    /^(img|dsc|dscf|dscn|pxl|mvimg|photo|image|screenshot|scan)[\s_-]?\d/i.test(t) ||
    /^\d+[-_.]\S/.test(t) ||
    (!/\s/.test(t) && (/_/.test(t) || (t.match(/-/g) ?? []).length >= 2))
  );
}

/** A piece visitors would see without a proper title. */
export const needsTitle = (title: string | null) => !title?.trim() || looksLikeFileName(title);
/** A piece hung at a guessed size. */
export const needsSize = (a: { width_cm: number | null; height_cm: number | null }) => !a.width_cm || !a.height_cm;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function readiness(input: ReadinessInput): Readiness {
  const name = input.museumName.trim();
  const bio = Boolean(input.bio?.trim());
  const untitled = input.hung.filter((a) => needsTitle(a.title)).length;
  const unsized = input.hung.filter(needsSize).length;
  const hung = input.hung.length;
  const reachable = Boolean(input.contactEmail?.trim() || input.website?.trim());

  const items: ReadinessItem[] = [
    {
      id: "name",
      done: !looksGenerated(name),
      title: "Name your museum",
      detail: looksGenerated(name)
        ? `“${name}” reads like a placeholder. Give it the name you want over the door.`
        : `“${name}” is over the door.`,
      gap: `A placeholder name over the door (“${name}”)`,
      href: "/studio/settings#museum-name",
      cta: "Rename",
    },
    {
      id: "about",
      done: bio,
      title: "Introduce yourself",
      detail: !bio
        ? "A few lines about you greet visitors at the door. A portrait, if you like, hangs on the last wall."
        : input.avatarUrl
          ? "Your words greet visitors, and your portrait hangs on the last wall."
          : "Your words greet visitors. A portrait, if you like, would hang on the last wall.",
      gap: "Nothing about you on the welcome wall",
      href: "/studio/settings#profile-bio",
      cta: "Add a bio",
    },
    {
      id: "labels",
      done: hung > 0 && untitled === 0 && unsized === 0,
      title: "Label every piece",
      detail: !hung
        ? "Once pieces are on the walls, give each a title and its size. With a size, a piece hangs at its real scale."
        : untitled || unsized
          ? `${labelSummary(untitled, unsized)} With a size, a piece hangs at its real scale.`
          : "Every piece on the walls has a title and hangs at its real size.",
      gap: !hung
        ? "Pieces without titles or sizes"
        : [
            untitled ? `${plural(untitled, "piece", "pieces")} titled with a file name or nothing` : "",
            unsized ? `${plural(unsized, "piece", "pieces")} hung at a guessed size` : "",
          ]
            .filter(Boolean)
            .join("; ") || "Pieces without titles or sizes",
      href: "/studio/artworks?label=1",
      cta: "Label them",
    },
    {
      id: "works",
      done: hung >= MIN_WORKS,
      title: `Hang at least ${MIN_WORKS} works`,
      detail:
        hung >= MIN_WORKS
          ? `${plural(hung, "work hangs", "works hang")} on the walls.`
          : `${hung ? `${plural(hung, "work hangs", "works hang")} so far.` : "Nothing hangs yet."} With ${MIN_WORKS} or more, a room reads as a show rather than an empty hall.`,
      gap: hung ? `Only ${plural(hung, "work", "works")} on the walls` : "Nothing on the walls",
      // pieces waiting in the library: hang them; none left: upload more
      href:
        input.artworkCount > hung
          ? input.firstRoomId
            ? `/studio/rooms/${input.firstRoomId}`
            : "/studio/rooms"
          : "/studio/artworks?upload=1",
      cta: input.artworkCount > hung ? "Hang more" : "Upload more",
    },
    {
      id: "contact",
      done: reachable,
      title: "Add a way to reach you",
      detail: reachable
          ? "Collectors can write to you from the last wall."
          : "An email or a website on the last wall, so a collector who loves a piece can ask about it.",
      gap: "No way to reach you from the last wall",
      href: "/studio/settings#profile-email",
      cta: "Add one",
    },
  ];

  const open = items.filter((i) => !i.done);
  return { items, done: items.length - open.length, total: items.length, gaps: open.map((i) => i.gap) };
}

/** "2 pieces need a title, and 1 needs a size." */
function labelSummary(untitled: number, unsized: number) {
  if (untitled && unsized) {
    return `${plural(untitled, "piece needs", "pieces need")} a title, and ${plural(unsized, "needs", "need")} a size.`;
  }
  if (untitled) return `${plural(untitled, "piece still has", "pieces still have")} a file name for a title.`;
  return `${plural(unsized, "piece needs", "pieces need")} a size.`;
}
