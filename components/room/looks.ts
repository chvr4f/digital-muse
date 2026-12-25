import * as THREE from "three";
import { getConcreteMaps, getMarbleMaps, getStoneWallMaps, getWoodFloorMaps } from "@/lib/textures";
import { ROOM_SHAPES, type RoomShape, type RoomStyle } from "@/lib/room";

/** How one room style looks: surfaces, light and how pictures are framed. */
export type Look = {
  background: string;
  exposure: number;
  /** Strength of the baked environment (soft fill and reflections). */
  environment: number;
  ambient: { intensity: number; color: string };
  hemisphere: { intensity: number; sky: string; ground: string };
  /** A couple of warm fills down the middle of the room (no shadows), as the hall has them; see fillsFor. */
  fills: { z: number; intensity: number; color: string }[];
  /** Painted pool of light around each picture (a cheap stand-in for a picture light). */
  pool: { color: string; opacity: number };
  /**
   * Each picture's own light (a picture light, at no cost): with the room's light it
   * brings pictures to about 90% of their file's brightness. Measured per style.
   */
  pictureGlow: number;
  frame: "gilt" | "black" | "dark";
  ceiling: string;
  fog?: { color: string; density: number };
  /** Ceiling fixture. */
  fixture: "laylight" | "strips" | "skylight" | "spots";
  /** Walnut wainscot and dado rail along the walls. */
  wainscot: boolean;
};

export const LOOKS: Record<RoomStyle, Look> = {
  classic_wood: {
    background: "#0b0908",
    exposure: 1.05,
    environment: 0.45,
    ambient: { intensity: 0.25, color: "#e9d9bf" },
    hemisphere: { intensity: 0.3, sky: "#f2e2c4", ground: "#1a120c" },
    fills: [
      { z: -6, intensity: 16, color: "#ffdcaa" },
      { z: -16, intensity: 16, color: "#ffdcaa" },
    ],
    pool: { color: "#ffd9a0", opacity: 0.32 },
    pictureGlow: 0.6,
    frame: "gilt",
    ceiling: "#d9cdb6",
    fixture: "laylight",
    wainscot: true,
  },
  white_cube: {
    background: "#d8d6d1",
    exposure: 1.0,
    environment: 0.8,
    ambient: { intensity: 0.55, color: "#ffffff" },
    hemisphere: { intensity: 0.55, sky: "#ffffff", ground: "#bdb9b2" },
    fills: [
      { z: -6, intensity: 14, color: "#fff7ec" },
      { z: -16, intensity: 14, color: "#fff7ec" },
    ],
    pool: { color: "#fff4e2", opacity: 0.1 },
    pictureGlow: 0.36,
    frame: "black",
    ceiling: "#f4f3f0",
    fixture: "strips",
    wainscot: false,
  },
  stone_hall: {
    background: "#09090b",
    exposure: 1.12,
    environment: 0.55,
    ambient: { intensity: 0.22, color: "#cfc8bc" },
    hemisphere: { intensity: 0.22, sky: "#e8dcc4", ground: "#0d0c0e" },
    fills: [
      { z: -6, intensity: 20, color: "#ffe2b4" },
      { z: -16, intensity: 20, color: "#ffe2b4" },
    ],
    pool: { color: "#ffe0ad", opacity: 0.3 },
    pictureGlow: 0.58,
    frame: "dark",
    ceiling: "#2a2620",
    fog: { color: "#0a0908", density: 0.012 },
    fixture: "skylight",
    wainscot: false,
  },
  dark_gallery: {
    background: "#050506",
    exposure: 1.1,
    environment: 0.18,
    ambient: { intensity: 0.06, color: "#b9b4c4" },
    hemisphere: { intensity: 0.05, sky: "#8a8597", ground: "#050506" },
    fills: [
      { z: -6, intensity: 4, color: "#ffd9a0" },
      { z: -16, intensity: 4, color: "#ffd9a0" },
    ],
    pool: { color: "#ffd59a", opacity: 0.62 },
    pictureGlow: 0.75,
    frame: "black",
    ceiling: "#0b0b0d",
    fog: { color: "#050506", density: 0.02 },
    fixture: "spots",
    wainscot: false,
  },
};

/**
 * The fills for a room of another size: the same places in proportion, and dimmer the nearer
 * they come to the walls, so pictures are lit alike in all three.
 */
export function fillsFor(look: Look, room: RoomShape) {
  const { depth, width } = ROOM_SHAPES.hall;
  return look.fills.map((f) => ({ ...f, z: (f.z / depth) * room.depth, intensity: f.intensity * (room.width / width) ** 2 }));
}

/** What surfaces are cut to: a room, or the hall in front of its door. */
export type Extent = Pick<RoomShape, "width" | "depth" | "height">;

export type Surfaces = {
  /** Side walls (as long as the room is deep) and end walls (as long as it is wide) tile differently. */
  sideWall: THREE.Material;
  endWall: THREE.Material;
  floor: THREE.Material;
  ceiling: THREE.Material;
};

const surfaceCache = new Map<string, Surfaces>();

function repeated<T extends THREE.Texture>(texture: T, x: number, y: number) {
  const t = texture.clone();
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

/**
 * Built once per style and size, on first use. The textures are painted in the browser once per
 * style: a size only repeats them so many times, so boards and slabs keep their scale.
 */
export function getSurfaces(style: RoomStyle, { width, depth, height }: Extent): Surfaces {
  const key = `${style} ${width}x${depth}x${height}`;
  const cached = surfaceCache.get(key);
  if (cached) return cached;
  const look = LOOKS[style];
  const ceiling = new THREE.MeshStandardMaterial({
    color: look.ceiling,
    roughness: 0.95,
    // a white cube's ceiling is lit by its own light strips
    emissive: style === "white_cube" ? "#9c9a96" : "#000000",
  });
  let surfaces: Surfaces;

  if (style === "stone_hall") {
    const stone = getStoneWallMaps();
    const wall = (length: number) =>
      new THREE.MeshStandardMaterial({
        // one texture tile ≈ 10 m wide (2.5 m panels) and 12 m tall
        map: repeated(stone.map, length / 10, height / 12),
        roughnessMap: repeated(stone.roughnessMap, length / 10, height / 12),
        normalMap: repeated(stone.normalMap, length / 10, height / 12),
        color: "#c8bda8",
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughness: 1,
        envMapIntensity: 0.5,
      });
    const marble = getMarbleMaps();
    surfaces = {
      sideWall: wall(depth),
      endWall: wall(width),
      floor: new THREE.MeshStandardMaterial({
        map: repeated(marble.map, width / 7, (depth * 3) / 22),
        roughnessMap: repeated(marble.roughnessMap, width / 7, (depth * 3) / 22),
        normalMap: repeated(marble.normalMap, width / 7, (depth * 3) / 22),
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.7,
        metalness: 0.2,
        envMapIntensity: 0.9,
      }),
      ceiling,
    };
  } else if (style === "classic_wood") {
    const wood = getWoodFloorMaps();
    const paint = new THREE.MeshStandardMaterial({ color: "#5a2823", roughness: 0.92, envMapIntensity: 0.35 });
    surfaces = {
      sideWall: paint,
      endWall: paint,
      floor: new THREE.MeshStandardMaterial({
        // boards ≈ 16 cm wide: a 1024 px tile of eight boards covers 1.3 m
        map: repeated(wood.map, width / 1.3, depth / 2.6),
        roughnessMap: repeated(wood.roughnessMap, width / 1.3, depth / 2.6),
        normalMap: repeated(wood.normalMap, width / 1.3, depth / 2.6),
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.62,
        envMapIntensity: 0.8,
      }),
      ceiling,
    };
  } else if (style === "white_cube") {
    const concrete = getConcreteMaps();
    const paint = new THREE.MeshStandardMaterial({ color: "#efede8", roughness: 0.95, envMapIntensity: 0.5 });
    surfaces = {
      sideWall: paint,
      endWall: paint,
      // pale polished concrete: the concrete's relief without its dark colour
      floor: new THREE.MeshStandardMaterial({
        color: "#c9c6c0",
        roughnessMap: repeated(concrete.roughnessMap, (width * 3) / 14, (depth * 5) / 22),
        normalMap: repeated(concrete.normalMap, (width * 3) / 14, (depth * 5) / 22),
        normalScale: new THREE.Vector2(0.25, 0.25),
        roughness: 0.55,
        envMapIntensity: 0.7,
      }),
      ceiling,
    };
  } else {
    const marble = getMarbleMaps();
    const paint = new THREE.MeshStandardMaterial({ color: "#1c1b1f", roughness: 0.96, envMapIntensity: 0.2 });
    surfaces = {
      sideWall: paint,
      endWall: paint,
      floor: new THREE.MeshStandardMaterial({
        map: repeated(marble.map, width / 7, (depth * 3) / 22),
        roughnessMap: repeated(marble.roughnessMap, width / 7, (depth * 3) / 22),
        normalMap: repeated(marble.normalMap, width / 7, (depth * 3) / 22),
        normalScale: new THREE.Vector2(0.35, 0.35),
        color: "#8c8a94",
        roughness: 0.75,
        metalness: 0.2,
        envMapIntensity: 0.25,
      }),
      ceiling,
    };
  }

  surfaceCache.set(key, surfaces);
  return surfaces;
}

/** Shared trim materials. */
export const trim = {
  walnut: new THREE.MeshStandardMaterial({ color: "#4a3322", roughness: 0.5, metalness: 0.05, envMapIntensity: 0.6 }),
  bronze: new THREE.MeshStandardMaterial({ color: "#8a7148", roughness: 0.32, metalness: 0.92 }),
  shadowGap: new THREE.MeshStandardMaterial({ color: "#1a1816", roughness: 0.9 }),
  blackFrame: new THREE.MeshStandardMaterial({ color: "#121214", roughness: 0.45, metalness: 0.2 }),
  giltFrame: new THREE.MeshStandardMaterial({ color: "#a17f45", roughness: 0.28, metalness: 0.95 }),
};

const labelCache = new Map<number, THREE.MeshStandardMaterial>();
/** The label's card. It shares its picture's light, so it can be read in the darkest room too. */
export function labelMaterial({ pictureGlow }: Look) {
  let material = labelCache.get(pictureGlow);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color: "#e8e3d8",
      emissive: "#e8e3d8",
      emissiveIntensity: Math.max(0, pictureGlow - 0.35) * 0.6,
      roughness: 0.9,
    });
    labelCache.set(pictureGlow, material);
  }
  return material;
}
