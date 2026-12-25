/**
 * Where every model and picture in the museum comes from, shown on /credits.
 * Keyed by the same `file` as `lib/customModels.ts`: a file used in the scene
 * that has no entry here is still listed, as "source and license to be added".
 */

export type Credit = {
  /** The work's title as its source names it (models; paintings use their wall text). */
  title?: string;
  /** Who made the file: the scan, model or photograph. */
  author?: { name: string; url?: string };
  /** The page the file was downloaded from. */
  source?: string;
  license?: { name: string; url?: string };
  /** Models only: its portrait for the credits page, under `public/`. */
  portrait?: string;
};

const CC_BY = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
export const CC0 = { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" };
const SMK = { name: "SMK – National Gallery of Denmark", url: "https://sketchfab.com/smkmuseum" };
const CMA = { name: "Cleveland Museum of Art", url: "https://sketchfab.com/clevelandart" };

/**
 * 3D models, by filename in `public/models/`. Filled in from the author, source and
 * license that Sketchfab writes into each .glb (`asset.extras`).
 * Only licenses that allow commercial use belong here (CC0, CC BY): Nike, Antinous
 * (CC BY-NC-SA) and The Fallen Angel (Sketchfab Standard) were removed for that reason.
 * TODO: confirm each license on its source page before launch.
 */
export const MODEL_CREDITS: Record<string, Credit> = {
  "discobolus.glb": {
    portrait: "models/thumbs/discobolus.webp",
    title: "Discobolus (The Discus Thrower)",
    author: SMK,
    source: "https://sketchfab.com/3d-models/discobolus-the-discus-thrower-50f50abf45414ad8a658325df7a5fcb3",
    license: CC0,
  },
  "apollo_belvedere.glb": {
    portrait: "models/thumbs/apollo_belvedere.webp",
    title: "Apollo Belvedere",
    author: SMK,
    source: "https://sketchfab.com/3d-models/apollo-belvedere-fe5c0cffdc2a4f3985872212c692af0c",
    license: CC0,
  },
  "kore.glb": {
    portrait: "models/thumbs/kore.webp",
    title: "Kore dressed in chiton and cape (epiblema)",
    author: SMK,
    source: "https://sketchfab.com/3d-models/kore-dressed-in-chiton-and-cape-epiblema-185f351f4d1249749b4c88b0d2c27511",
    license: CC0,
  },
  "memnon.glb": {
    portrait: "models/thumbs/memnon.webp",
    title: "Memnon of Ethiopia",
    author: SMK,
    source: "https://sketchfab.com/3d-models/memnon-of-ethiopia-55dad8f5a12544f0b2f40183ef919932",
    license: CC0,
  },
  "doryphoros.glb": {
    portrait: "models/thumbs/doryphoros.webp",
    title: "Doryphoros (The Spear Bearer)",
    author: SMK,
    source: "https://sketchfab.com/3d-models/doryphoros-the-spear-bearer-2b213f98afa742a5880af130b4d4eddc",
    license: CC0,
  },
  "terpsichore.glb": {
    portrait: "models/thumbs/terpsichore.webp",
    title: "Terpsichore Lyran (Muse of Lyric Poetry), Antonio Canova, 1816",
    author: CMA,
    source: "https://sketchfab.com/3d-models/1968212-terpsichore-lyran-6827af1276ab407ebbfa1e7d0a4b9a19",
    license: CC0,
  },
  "zeus_artemision.glb": {
    portrait: "models/thumbs/zeus_artemision.webp",
    title: "Zeus or Poseidon from the Artemision",
    author: SMK,
    source: "https://sketchfab.com/3d-models/zeus-or-poseidon-from-the-artemision-d4876aa609304682945145debedfc77e",
    license: CC0,
  },
  "venus.glb": {
    portrait: "models/thumbs/venus.webp",
    title: "Venus de Milo (Aphrodite of Milos)",
    author: SMK,
    source: "https://sketchfab.com/3d-models/venus-de-milo-aphrodite-of-milos-53082b5d6cef4c34a9701a2a24f58075",
    license: CC0,
  },
  "thinker.glb": {
    portrait: "models/thumbs/thinker.webp",
    title: "The Thinker by Auguste Rodin",
    author: { name: "Rigsters", url: "https://sketchfab.com/rigsters" },
    source: "https://sketchfab.com/3d-models/the-thinker-by-auguste-rodin-08a1e693c9674a3292dec2298b09e0ae",
    license: CC_BY,
  },
  "angel_wings.glb": {
    portrait: "models/thumbs/angel_wings.webp",
    title: "Angel Wings",
    author: { name: "Boooooop", url: "https://sketchfab.com/boooop" },
    source: "https://sketchfab.com/3d-models/angel-wings-917b4019a1614d179e70cda895fd3f16",
    license: CC_BY,
  },
};

/** An object's page at The Met, whose photographs of public-domain works are CC0. */
const met = (id: number): Credit => ({ source: `https://www.metmuseum.org/art/collection/search/${id}`, license: CC0 });

/**
 * Painting images, by path under `public/`. Titles, artists and dates come from
 * `PAINTING_IMAGES` in `lib/customModels.ts`. Each was matched, by its artist, subject and
 * proportions, to a record marked public domain in The Met's Open Access catalogue
 * (MetObjects.csv, December 2026), or comes from Cleveland's open collection.
 */
export const IMAGE_CREDITS: Record<string, Credit> = {
  "models/paintings/DP145898.jpg": met(436830),
  "models/paintings/DP123844.jpg": met(435905),
  "models/paintings/DP-17624-001.jpg": met(437093),
  "models/paintings/DP-25464-001.jpg": met(438144),
  "models/paintings/DP-31527-001.jpg": met(436430),
  "models/paintings/rembrandt_aristotle.jpg": met(437394),
  "models/paintings/woman_painter_still_life.jpg": met(875634),
  "models/paintings/monet_red_kerchief.jpg": { source: "https://clevelandart.org/art/1958.39", license: CC0 },
  "models/paintings/vermeer_water_pitcher.jpg": met(437881),
  "models/paintings/turner_venice.jpg": met(437853),
};
