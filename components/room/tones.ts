import type { CSSProperties } from "react";
import type { RoomStyle, Wall } from "@/lib/room";

/** Wall, floor and frame colours of each style, for flat drawings of the walls. */
export const WALL_TONE: Record<RoomStyle, { wall: string; floor: string; frame: string; mark: string }> = {
  classic_wood: { wall: "#41201c", floor: "#6b4c31", frame: "#a17f45", mark: "#ece7dd" },
  white_cube: { wall: "#e9e7e2", floor: "#c9c6c0", frame: "#121214", mark: "#5c574f" },
  stone_hall: { wall: "#6a6052", floor: "#151318", frame: "#1a1712", mark: "#ece7dd" },
  dark_gallery: { wall: "#1c1b1f", floor: "#0e0e10", frame: "#121214", mark: "#ece7dd" },
};

/**
 * The same walls behind text, on the museum's plain page and a work's own page. The stone is a shade
 * deeper than in the drawings so small print on it stays readable; every pair of a wall and its
 * words is at least 4.5:1. The names are the site's own colour tokens, so whatever stands on
 * the wall (labels, links, prices) turns dark on the white one by itself.
 */
const LIGHT_WORDS = { "--color-ash": "#c9c2b5", "--color-stone": "#b5ad9f", "--color-gilt": "#dcb07c", "--color-gilt-bright": "#ecd0a4" };
export const WALL_WORDS: Record<RoomStyle, CSSProperties> = {
  classic_wood: { "--wall": "#3a1d19", ...LIGHT_WORDS } as CSSProperties,
  stone_hall: { "--wall": "#453f35", ...LIGHT_WORDS, "--color-stone": "#bdb5a8" } as CSSProperties,
  dark_gallery: { "--wall": "#1c1b1f", ...LIGHT_WORDS } as CSSProperties,
  white_cube: {
    "--wall": "#e9e7e2",
    "--color-bone": "#1b1916",
    "--color-ash": "#4d4942",
    "--color-stone": "#635e55",
    "--color-gilt": "#76531f",
    "--color-gilt-bright": "#5d4116",
  } as CSSProperties,
};

/** The walls in tour order. */
export const WALL_ORDER: Wall[] = ["left", "back", "right", "entrance"];
