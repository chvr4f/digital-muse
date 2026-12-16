import type { RoomStyle, Wall } from "@/lib/room";

/** Wall, floor and frame colours of each style, for flat drawings of the walls. */
export const WALL_TONE: Record<RoomStyle, { wall: string; floor: string; frame: string; mark: string }> = {
  classic_wood: { wall: "#41201c", floor: "#6b4c31", frame: "#a17f45", mark: "#ece7dd" },
  white_cube: { wall: "#e9e7e2", floor: "#c9c6c0", frame: "#121214", mark: "#5c574f" },
  stone_hall: { wall: "#6a6052", floor: "#151318", frame: "#1a1712", mark: "#ece7dd" },
  dark_gallery: { wall: "#1c1b1f", floor: "#0e0e10", frame: "#121214", mark: "#ece7dd" },
};

/** The walls in tour order. */
export const WALL_ORDER: Wall[] = ["left", "back", "right", "entrance"];
