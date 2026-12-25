/**
 * An exhibition room, shared by the 2D hanging plan, the 3D walk-through and
 * the public museum. Units are metres; the entrance wall is at z = 0 and the
 * room runs back to z = -depth. This is the hall, the largest of three sizes:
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
    name: "Oxblood salon",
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

export type RoomSize = "cabinet" | "gallery" | "hall";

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

/** One size of room: its measurements and the places on its walls. */
export type RoomShape = {
  id: RoomSize;
  name: string;
  blurb: string;
  width: number;
  depth: number;
  height: number;
  doorWidth: number;
  doorHeight: number;
  slots: Slot[];
  /** Real length of each wall, for drawing them to scale. */
  walls: Record<Wall, number>;
  /** Each place's mirror image across the room's centre line (the middle of the back wall is its own). */
  mirror: number[];
  /** Where pictures go when the planned places are taken: see pickSlots. */
  preference: number[];
};

/** Height of a picture's centre, and of visitors' eyes, in every room. */
export const HANG_Y = 2.05;
export const EYE_Y = 1.7;

const range = (n: number) => Array.from({ length: n }, (_, k) => k);
/** 0..n-1 from the middle out: 7 → 3, 2, 4, 1, 5, 0, 6. */
const fromMiddle = (n: number) => range(n).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2) || a - b);

/**
 * Builds a room's wall places in tour order: down the left wall, across the
 * back, up the right wall, then the entrance wall on the way out.
 */
function shape(
  room: Omit<RoomShape, "slots" | "walls" | "mirror" | "preference">,
  /** z of the side walls' places from the door; x of the back wall's; x of the entrance wall's as you face it from inside. */
  places: { side: number[]; back: number[]; entrance: number[] },
): RoomShape {
  const half = room.width / 2;
  const side = { rotationY: Math.PI / 2, maxWidth: 2.1, maxHeight: 2.4 };
  const slots: Slot[] = [
    ...places.side.map((z) => ({
      ...side,
      wall: "left" as const,
      position: [-half, HANG_Y, z] as [number, number, number],
      along: -z / room.depth, // facing the left wall, the entrance is on your left
    })),
    ...places.back.map((x) => ({
      wall: "back" as const,
      position: [x, HANG_Y, -room.depth] as [number, number, number],
      rotationY: 0,
      maxWidth: 2.1,
      maxHeight: 2.6,
      along: (x + half) / room.width,
    })),
    ...[...places.side].reverse().map((z) => ({
      ...side,
      wall: "right" as const,
      position: [half, HANG_Y, z] as [number, number, number],
      rotationY: -Math.PI / 2,
      along: 1 - -z / room.depth,
    })),
    ...places.entrance.map((x) => ({
      wall: "entrance" as const,
      position: [x, HANG_Y, 0] as [number, number, number],
      rotationY: Math.PI,
      maxWidth: 1.9,
      maxHeight: 2.2,
      along: (half - x) / room.width,
    })),
  ].map((slot, index) => ({ ...slot, index }));

  const on = (wall: Wall) => slots.filter((s) => s.wall === wall).map((s) => s.index);
  const mirror = slots.map((s) => {
    const wall = s.wall === "left" ? "right" : s.wall === "right" ? "left" : s.wall;
    const [x, , z] = s.position;
    return slots.find((t) => t.wall === wall && Math.abs(t.position[0] + x) < 1e-6 && Math.abs(t.position[2] - z) < 1e-6)!.index;
  });
  const [left, back] = [on("left"), on("back")];
  // the entrance wall, either side of the door: the inner pair, then the outer
  const entrance = on("entrance").sort((a, b) => Math.abs(slots[a].position[0]) - Math.abs(slots[b].position[0]) || a - b);
  return {
    ...room,
    slots,
    walls: { left: room.depth, back: room.width, right: room.depth, entrance: room.width },
    mirror,
    preference: [
      ...fromMiddle(back.length).map((k) => back[k]),
      ...fromMiddle(left.length).flatMap((k) => [left[k], mirror[left[k]]]),
      ...entrance,
    ],
  };
}

/**
 * The three sizes. Keep the number of places in step with room_places() in the SQL migration.
 * The hall is the first room Muse ever had: its places keep their numbers, which rooms in the
 * database refer to.
 */
export const ROOM_SHAPES: Record<RoomSize, RoomShape> = {
  cabinet: shape(
    {
      id: "cabinet",
      name: "Cabinet",
      blurb: "Small and close. A handful of works fills it.",
      width: 8,
      depth: 8,
      height: 5,
      doorWidth: 2.4,
      doorHeight: 3,
    },
    { side: [-2.55, -5.45], back: [-2.5, 0, 2.5], entrance: [] },
  ),
  gallery: shape(
    {
      id: "gallery",
      name: "Gallery",
      blurb: "Room for a series, with space to step back.",
      width: 10,
      depth: 13,
      height: 5.4,
      doorWidth: 2.8,
      doorHeight: 3.3,
    },
    { side: [-2.6, -5.2, -7.8, -10.4], back: [-3, 0, 3], entrance: [3.25, -3.25] },
  ),
  hall: shape(
    {
      id: "hall",
      name: "Hall",
      blurb: "The full architecture, for a large show.",
      width: 14,
      depth: 22,
      height: 6,
      doorWidth: 3,
      doorHeight: 3.6,
    },
    { side: range(7).map((k) => -3 - k * 2.6), back: [-5, -2.5, 0, 2.5, 5], entrance: [5.35, 2.85, -2.85, -5.35] },
  ),
};

export const ROOM_SIZES = Object.values(ROOM_SHAPES);
/** The most places any room has. */
export const MOST_PLACES = Math.max(...ROOM_SIZES.map((r) => r.slots.length));

export function isRoomSize(value: unknown): value is RoomSize {
  return typeof value === "string" && Object.hasOwn(ROOM_SHAPES, value);
}

/** The shape of a room; anything unknown is a hall, as every room was before sizes. */
export function roomShape(size: string | null | undefined): RoomShape {
  return isRoomSize(size) ? ROOM_SHAPES[size] : ROOM_SHAPES.hall;
}

/** The smallest room that takes `count` pictures. */
export function sizeFor(count: number): RoomSize {
  return ROOM_SIZES.find((r) => r.slots.length >= count)?.id ?? "hall";
}

/** `n` of a wall's `length` places, spread evenly and symmetrically about its middle. */
function spread(n: number, length: number): number[] {
  return Array.from({ length: Math.min(n, length) }, (_, i) => Math.round(((i + 0.5) * length) / n - 0.5));
}

/**
 * How a room of `count` pictures hangs: the back wall first, centred (one in
 * the middle, two either side of it…), then the side walls in facing pairs,
 * spread along them, and the entrance wall last.
 */
function plan({ slots, mirror, preference }: RoomShape, count: number): number[] {
  const back = slots.filter((s) => s.wall === "back").map((s) => s.index);
  const left = slots.filter((s) => s.wall === "left").map((s) => s.index);
  const onBack = Math.min(count, back.length);
  const onSides = Math.min(count - onBack, left.length * 2);
  return [
    ...spread(onBack, back.length).map((k) => back[k]),
    ...spread(Math.ceil(onSides / 2), left.length).map((k) => left[k]),
    ...spread(Math.floor(onSides / 2), left.length).map((k) => mirror[left[k]]),
    ...preference.filter((i) => slots[i].wall === "entrance").slice(0, Math.max(0, count - onBack - onSides)),
  ];
}

/**
 * Which free slots `count` new pictures should go to, in tour order. First the
 * mirror images of pictures already hung (so a lopsided wall evens out), then
 * the places a room with all its pictures would use (see plan): a sparse room
 * is centred on the back wall and balanced left and right. Places already
 * taken push the rest to the best free ones. Returns at most as many as are free.
 */
export function pickSlots(count: number, taken: Iterable<number> = [], room: RoomShape = ROOM_SHAPES.hall): number[] {
  if (count <= 0) return [];
  const { slots, mirror, preference } = room;
  const used = new Set(taken);
  const picked: number[] = [];
  for (const i of preference) {
    if (picked.length >= count) break;
    if (!used.has(i) && mirror[i] !== i && used.has(mirror[i])) picked.push(i);
  }
  for (const i of plan(room, Math.min(slots.length, used.size + count))) {
    if (picked.length >= count) break;
    if (!used.has(i) && !picked.includes(i)) picked.push(i);
  }
  for (const i of preference) {
    if (picked.length >= count) break;
    if (!used.has(i) && !picked.includes(i)) picked.push(i);
  }
  return picked.sort((a, b) => a - b);
}

/**
 * The same hang in a room of another size: every piece keeps its turn in the tour, on the
 * places a room of that size would use. Null when they don't all fit.
 */
export function refit<T extends { slot: number }>(hung: T[], to: RoomShape): T[] | null {
  if (hung.length > to.slots.length) return null;
  const places = pickSlots(hung.length, [], to);
  return [...hung].sort((a, b) => a.slot - b.slot).map((h, i) => ({ ...h, slot: places[i] }));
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

/** Where a visitor stands and how they look: x across the room, y eye height, z along it; yaw 0 looks towards the back wall. */
export type Viewpoint = { x: number; y: number; z: number; yaw: number; pitch: number };

const clampTo = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Where to stand to take in a hung picture and its wall label: square in front
 * of it, far enough back that the two fill most of a view `fov` degrees high on
 * a screen `aspect` wide, and never further than the room allows. The frame (8 cm
 * a side at most) and the label to its right are as RoomScene draws them.
 */
export function viewpointFor(
  slot: Slot,
  size: { width: number; height: number },
  aspect: number,
  fov: number,
  room: RoomShape = ROOM_SHAPES.hall,
): Viewpoint {
  const tan = Math.tan((fov * Math.PI) / 360);
  const left = size.width / 2 + 0.08;
  const right = size.width / 2 + 0.55;
  const fill = 0.7;
  const fit = Math.max((size.height + 0.16) / 2 / tan, (left + right) / 2 / (tan * Math.max(0.3, aspect))) / fill;
  const across = slot.wall === "left" || slot.wall === "right";
  const distance = clampTo(fit, 1.8, across ? room.width - 3 : Math.max(room.depth - 8, room.depth * 0.6));
  // the wall's outward normal and its rightward direction, as a visitor facing it sees them
  const r = slot.rotationY;
  const shift = (right - left) / 2; // centre the picture and its label together
  const [px, , pz] = slot.position;
  // eyes nearly level with the picture, so its frame stays square rather than leaning in at the top;
  // a touch below its centre, which sets it a little high, clear of the controls along the bottom
  const y = HANG_Y - 0.12;
  return {
    x: clampTo(px + Math.sin(r) * distance + Math.cos(r) * shift, -room.width / 2 + 0.6, room.width / 2 - 0.6),
    y,
    z: clampTo(pz + Math.cos(r) * distance - Math.sin(r) * shift, -room.depth + 0.6, -0.6),
    yaw: r,
    pitch: Math.max(0, Math.atan2(HANG_Y - y, distance) - 0.05),
  };
}
