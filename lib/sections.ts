/**
 * The eight scroll sections of the landing page, in walk order. Each has a
 * fixed text panel in the Overlay and a 100vh spacer carrying its id, so
 * `/#membership`-style links resolve.
 */
export const SECTIONS = [
  { id: "welcome", label: "Welcome" },
  { id: "space", label: "The Space" },
  { id: "exhibitions", label: "Exhibitions" },
  { id: "work", label: "The Work" },
  { id: "curator", label: "The Curator" },
  { id: "store", label: "The Store" },
  { id: "membership", label: "Membership" },
  { id: "doors", label: "The Doors Are Open" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export const SECTION_COUNT = SECTIONS.length;

export function sectionIndex(id: string) {
  return SECTIONS.findIndex((s) => s.id === id);
}

type Scroller = (y: number, immediate: boolean) => void;
let scroller: Scroller | null = null;
let targets: (() => number[]) | null = null;

/** Experience registers Lenis here (null on teardown). */
export function registerScroller(fn: Scroller | null) {
  scroller = fn;
}

/** The Overlay registers each section's resting point (middle of its hold), in px of scroll. */
export function registerSectionTargets(fn: (() => number[]) | null) {
  targets = fn;
}

/** Each section's resting point, or null before the Overlay has mounted and measured. */
export function sectionTargets() {
  const ys = targets?.();
  return ys && ys.length === SECTION_COUNT && ys.every(Number.isFinite) ? ys : null;
}

/** The section whose resting point is closest to a scroll offset. */
export function nearestSection(scrollY: number) {
  const ys = sectionTargets();
  if (!ys) return null;
  let index = 0;
  ys.forEach((y, i) => {
    if (Math.abs(y - scrollY) < Math.abs(ys[index] - scrollY)) index = i;
  });
  return { index, y: ys[index] };
}

/**
 * Scroll to a section's resting point: the camera walks to the next room and cuts
 * to one further away (see Experience); `immediate` always cuts. Returns false when
 * the 3D page isn't mounted, letting a plain `#id` link take over.
 */
export function scrollToSection(id: string, { immediate = false } = {}) {
  const i = sectionIndex(id);
  const y = i < 0 ? NaN : (sectionTargets()?.[i] ?? NaN);
  if (!Number.isFinite(y)) return false;
  if (scroller) scroller(y, immediate);
  else window.scrollTo(0, y);
  return true;
}
