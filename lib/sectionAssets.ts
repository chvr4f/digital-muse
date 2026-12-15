/**
 * Which rooms' models and pictures are loaded. Nothing loads up front: a room's
 * assets load once the visitor is in that section or the one before it (the
 * current room's and the next one's), and stay loaded after that. A link to
 * /#membership loads Membership and the room after it, not the whole walk.
 *
 * Plain module state, shared by the DOM layer (scroll, intro screen) and the
 * 3D layer; React reads it through `useSyncExternalStore`.
 */

/** Bit i set: section i (index into SECTIONS) has been the current section this visit. */
let visited = 0;
const listeners = new Set<() => void>();

export function visitedSections() {
  return visited;
}

export function subscribeVisitedSections(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Called on scroll with the current section. */
export function noteSectionVisited(index: number) {
  const next = visited | (1 << index);
  if (next === visited) return;
  visited = next;
  listeners.forEach((l) => l());
}

/** Should a room's assets be loaded: the visitor is (or was) in it or in the section before it. */
export function sectionInReach(mask: number, index: number) {
  return ((mask >> index) & 1) === 1 || (index > 0 && ((mask >> (index - 1)) & 1) === 1);
}

/** A fresh visit (coming back from /signup etc.) starts over. */
export function resetVisitedSections() {
  visited = 0;
  listeners.forEach((l) => l());
}

// ——— what is still on its way (the intro screen waits for the first rooms) ———

/** One token per mounted asset group that hasn't finished loading. */
const pending = new Set<object>();
const finished = new WeakSet<object>();

export function trackLoading(token: object) {
  if (!finished.has(token)) pending.add(token);
}

export function finishLoading(token: object) {
  finished.add(token);
  pending.delete(token);
}

export function untrackLoading(token: object) {
  pending.delete(token);
}

/** How many mounted asset groups are still loading. */
export function loadingCount() {
  return pending.size;
}
