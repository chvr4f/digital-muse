/**
 * Shared mutable world state, written by the DOM layer (Lenis, pointer events,
 * loader) and read every frame inside the R3F loop. Kept outside React state
 * so scroll/mouse updates never trigger re-renders.
 */
export const world = {
  /** Global scroll progress, 0..1 across the whole walk-through. */
  progress: 0,
  /** Normalized pointer, -1..1 from viewport center. */
  mouse: { x: 0, y: 0 },
  /** Set when the preloader has fully revealed the scene (ms timestamp). */
  revealedAt: 0,
  /** The 3D scene has mounted and asked for the first rooms' models and pictures. */
  sceneStarted: false,
  /** Coarse pointer / small screen — used to dial effects down. */
  isMobile: false,
  /** DOM callback the 3D layer invokes when a painting is clicked. */
  openArtwork: null as ((id: number) => void) | null,
  /** performance.now() of the last scroll, pointer, or resize input. */
  lastInput: 0,
  /** The camera is still easing toward its scroll / cursor / intro target. */
  cameraMoving: true,
  /** Stop rendering entirely (the artwork viewer covers the canvas). */
  paused: false,
  /** prefers-reduced-motion: the camera cuts between rooms instead of flying. */
  reducedMotion: false,
  /** Scroll progress (0..1) of the nearest section's resting point. */
  restProgress: 0,
  /** The page jumped (a link to a far room, a page opened part-way down): the next frame starts there, no flight. */
  cut: false,
  /** Touch look-around in The Work, -1..1 (a sideways swipe; the cursor does this with a mouse). */
  pan: 0,
};

export function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Timestamp (ms) for a GSAP ticker listener. GSAP's own `time` argument is
 * Date.now() when the callback happens to run; its fourth argument is the rAF
 * timestamp, locked to the display refresh — except on a manual tick (true)
 * or when the ticker wakes up (2). Same time origin as performance.now().
 */
export function tickerTime(rafTime: unknown) {
  return typeof rafTime === "number" && rafTime > 2 ? rafTime : performance.now();
}

/** Frame-rate independent exponential damping. */
export function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}
