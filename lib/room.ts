/**
 * One exhibition room, shared by the 2D hanging plan, the 3D walk-through and
 * (later) the public museum. Units are metres; the entrance wall is at z = 0
 * and the room runs back to z = -DEPTH.
 *
 *            back wall (5 slots)
 *        ┌──────────────────────┐ z = -22
 *        │                      │
 *  left  │                      │  right
 *  wall  │                      │  wall
 * (7)    │                      │  (7)
 *        │                      │
 *        └──────┐  door  ┌──────┘ z = 0
 *     entrance wall (2 + 2 slots)
 */

export type RoomStyle = "classic_wood" | "white_cube" | "stone_hall" | "dark_gallery";

export const ROOM_STYLES: { id: RoomStyle; name: string; blurb: string; preview: string }[] = [
  {
    id: "classic_wood",
    name: "Classic wood",
    blurb: "Oxblood walls, walnut wainscot, an oak floor. The old masters' room.",
    preview: "/rooms/classic_wood.jpg",
  },
  {
    id: "white_cube",
    name: "White cube",
    blurb: "Bright, quiet and neutral. Nothing between the visitor and the work.",
    preview: "/rooms/white_cube.jpg",
  },
  {
    id: "stone_hall",
    name: "Stone hall",
    blurb: "Limestone panels over dark marble, in warm light. The house style.",
    preview: "/rooms/stone_hall.jpg",
  },
  {
    id: "dark_gallery",
    name: "Dark gallery",
    blurb: "Charcoal walls and pools of light. Every piece is a small stage.",
    preview: "/rooms/dark_gallery.jpg",
  },
];

export function isRoomStyle(value: unknown): value is RoomStyle {
  return ROOM_STYLES.some((s) => s.id === value);
}

export const ROOM = {
  width: 14,
  depth: 22,
  height: 6,
  doorWidth: 3,
  doorHeight: 3.6,
  /** Height of a picture's centre. */
  hangY: 2.05,
  /** Where visitors' eyes are. */
  eyeY: 1.7,
};

export type Wall = "left" | "back" | "right" | "entrance";

export type Slot = {
  index: number;
  wall: Wall;
  /** Centre of the picture, on the wall's face. */
  position: [number, number, number];
  rotationY: number;
  /** The largest picture the slot takes, frame excluded. */
  maxWidth: number;
  maxHeight: number;
  /** Where along its wall, 0..1 from the wall's left end as you face it (for the 2D plan). */
  along: number;
};

const HALF = ROOM.width / 2;
const SIDE_Z = Array.from({ length: 7 }, (_, k) => -3 - k * 2.6); // -3 … -18.6
const BACK_X = [-5, -2.5, 0, 2.5, 5];
const ENTRANCE_X = [5.35, 2.85, -2.85, -5.35]; // as you face the entrance from inside: left to right

/**
 * The 23 wall slots in tour order: down the left wall, across the back,
 * up the right wall, then the entrance wall on the way out.
 */
export const SLOTS: Slot[] = [
  ...SIDE_Z.map((z) => ({
    wall: "left" as const,
    position: [-HALF, ROOM.hangY, z] as [number, number, number],
    rotationY: Math.PI / 2,
    maxWidth: 2.1,
    maxHeight: 2.4,
    along: (-z) / ROOM.depth, // facing the left wall, the entrance is on your left
  })),
  ...BACK_X.map((x) => ({
    wall: "back" as const,
    position: [x, ROOM.hangY, -ROOM.depth] as [number, number, number],
    rotationY: 0,
    maxWidth: 2.1,
    maxHeight: 2.6,
    along: (x + HALF) / ROOM.width,
  })),
  ...[...SIDE_Z].reverse().map((z) => ({
    wall: "right" as const,
    position: [HALF, ROOM.hangY, z] as [number, number, number],
    rotationY: -Math.PI / 2,
    maxWidth: 2.1,
    maxHeight: 2.4,
    along: 1 - (-z) / ROOM.depth,
  })),
  ...ENTRANCE_X.map((x) => ({
    wall: "entrance" as const,
    position: [x, ROOM.hangY, 0] as [number, number, number],
    rotationY: Math.PI,
    maxWidth: 1.9,
    maxHeight: 2.2,
    along: (HALF - x) / ROOM.width,
  })),
].map((slot, index) => ({ ...slot, index }));

/** Slots that make a balanced show on their own; the entrance wall fills last. */
const MAIN_SLOTS = SLOTS.filter((s) => s.wall !== "entrance").map((s) => s.index);
const ENTRANCE_SLOTS = SLOTS.filter((s) => s.wall === "entrance").map((s) => s.index);

export const SLOTS_PER_ROOM = SLOTS.length;

/**
 * Which free slots `count` new pictures should go to: spread evenly around the
 * room in tour order, so three pictures hang left, back and right rather than
 * side by side. Returns at most as many slots as are free.
 */
export function pickSlots(count: number, taken: Iterable<number> = []): number[] {
  const used = new Set(taken);
  const main = MAIN_SLOTS.filter((i) => !used.has(i));
  const entrance = ENTRANCE_SLOTS.filter((i) => !used.has(i));
  if (count <= 0) return [];
  if (count >= main.length) return [...main, ...entrance.slice(0, count - main.length)];
  return Array.from({ length: count }, (_, i) => main[Math.floor(((i + 0.5) * main.length) / count)]);
}

/**
 * How big a picture hangs: its real size when known (so a sketch looks like a
 * sketch next to a canvas), otherwise a generous default, always inside the slot.
 */
export function pictureSize(
  slot: Slot,
  aspect: number,
  realCm?: { width: number | null; height: number | null },
): { width: number; height: number } {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  let height: number;
  if (realCm?.height) height = realCm.height / 100;
  else if (realCm?.width) height = realCm.width / 100 / safeAspect;
  else height = Math.min(1.9, slot.maxHeight);
  height = Math.max(0.35, Math.min(height, slot.maxHeight, slot.maxWidth / safeAspect));
  return { width: height * safeAspect, height };
}

export const WALL_LABELS: Record<Wall, string> = {
  left: "Left wall",
  back: "Back wall",
  right: "Right wall",
  entrance: "Entrance wall",
};

/** Real length of each wall, for drawing them to scale. */
export const WALL_LENGTH: Record<Wall, number> = {
  left: ROOM.depth,
  back: ROOM.width,
  right: ROOM.depth,
  entrance: ROOM.width,
};

/** Where a visitor stands and how they look: x across the room, y eye height, z along it; yaw 0 looks towards the back wall. */
export type Viewpoint = { x: number; y: number; z: number; yaw: number; pitch: number };

const clampTo = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Where to stand to take in a hung picture and its wall label: square in front
 * of it, far enough back that the two fill most of a view `fov` degrees high on
 * a screen `aspect` wide, and never further than the room allows. The frame (8 cm
 * a side at most) and the label to its right are as RoomScene draws them.
 */
export function viewpointFor(slot: Slot, size: { width: number; height: number }, aspect: number, fov: number): Viewpoint {
  const tan = Math.tan((fov * Math.PI) / 360);
  const left = size.width / 2 + 0.08;
  const right = size.width / 2 + 0.55;
  const fill = 0.7;
  const fit = Math.max((size.height + 0.16) / 2 / tan, (left + right) / 2 / (tan * Math.max(0.3, aspect))) / fill;
  const across = slot.wall === "left" || slot.wall === "right";
  const distance = clampTo(fit, 1.8, across ? ROOM.width - 3 : ROOM.depth - 8);
  // the wall's outward normal and its rightward direction, as a visitor facing it sees them
  const r = slot.rotationY;
  const shift = (right - left) / 2; // centre the picture and its label together
  const [px, , pz] = slot.position;
  // eyes nearly level with the picture, so its frame stays square rather than leaning in at the top;
  // a touch below its centre, which sets it a little high, clear of the controls along the bottom
  const y = ROOM.hangY - 0.12;
  return {
    x: clampTo(px + Math.sin(r) * distance + Math.cos(r) * shift, -HALF + 0.6, HALF - 0.6),
    y,
    z: clampTo(pz + Math.cos(r) * distance - Math.sin(r) * shift, -ROOM.depth + 0.6, -0.6),
    yaw: r,
    pitch: Math.max(0, Math.atan2(ROOM.hangY - y, distance) - 0.05),
  };
}
