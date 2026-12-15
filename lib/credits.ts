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
};

const CC_BY = { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" };
const CC_BY_NC_SA = { name: "CC BY-NC-SA 4.0", url: "https://creativecommons.org/licenses/by-nc-sa/4.0/" };
const CC0 = { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" };

/**
 * 3D models, by filename in `public/models/`. Filled in from the author, source and
 * license that Sketchfab writes into each .glb (`asset.extras`).
 * TODO: confirm each license on its source page before launch. Nike and Antinous are
 * NonCommercial (BY-NC-SA) and The Fallen Angel is under Sketchfab's Standard license:
 * check that both allow use on a paid product and serving the file on the web.
 */
export const MODEL_CREDITS: Record<string, Credit> = {
  "fallen_angel.glb": {
    title: "The Fallen Angel Alexandre Cabanel",
    author: { name: "Natalia Dyszy", url: "https://sketchfab.com/natdys" },
    source: "https://sketchfab.com/3d-models/the-fallen-angel-alexandre-cabanel-ac5456b9f4714bee9e63c5db67186778",
    license: { name: "Sketchfab Standard", url: "https://sketchfab.com/licenses" },
  },
  "nike.glb": {
    title: "105.FA.11 Nike Samothrace",
    author: { name: "Ancient World 3D", url: "https://sketchfab.com/ancientworld3d" },
    source: "https://sketchfab.com/3d-models/105fa11-nike-samothrace-96d1f625700a49eba8c6f355279f3973",
    license: CC_BY_NC_SA,
  },
  "venus.glb": {
    title: "Venus de Milo (Aphrodite of Milos)",
    author: { name: "SMK – National Gallery of Denmark", url: "https://sketchfab.com/smkmuseum" },
    source: "https://sketchfab.com/3d-models/venus-de-milo-aphrodite-of-milos-53082b5d6cef4c34a9701a2a24f58075",
    license: CC0,
  },
  "thinker.glb": {
    title: "The Thinker by Auguste Rodin",
    author: { name: "Rigsters", url: "https://sketchfab.com/rigsters" },
    source: "https://sketchfab.com/3d-models/the-thinker-by-auguste-rodin-08a1e693c9674a3292dec2298b09e0ae",
    license: CC_BY,
  },
  "antinous.glb": {
    title: "Antinous",
    author: { name: "The British Museum", url: "https://sketchfab.com/britishmuseum" },
    source: "https://sketchfab.com/3d-models/antinous-62886082c3b144d18ca516b396cf29f5",
    license: CC_BY_NC_SA,
  },
  "angel_wings.glb": {
    title: "Angel Wings",
    author: { name: "Boooooop", url: "https://sketchfab.com/boooop" },
    source: "https://sketchfab.com/3d-models/angel-wings-917b4019a1614d179e70cda895fd3f16",
    license: CC_BY,
  },
};

/**
 * Painting images, by path under `public/`. Titles, artists and dates come from
 * `PAINTING_IMAGES` in `lib/customModels.ts`.
 * TODO: fill in `source` and `license` for every image. The DP… filenames look like
 * image ids from The Metropolitan Museum of Art's Open Access collection, and
 * rembrandt_aristotle.jpg carries The Met's accession number 61.198 in its metadata.
 * Find each on metmuseum.org/art/collection and confirm it is marked Open Access
 * (public domain, CC0) before adding the license here.
 */
export const IMAGE_CREDITS: Record<string, Credit> = {
  "models/paintings/DP145898.jpg": {}, // TODO: source and license
  "models/paintings/DP123844.jpg": {}, // TODO: source and license
  "models/paintings/DP-17624-001.jpg": {}, // TODO: source and license
  "models/paintings/DP-25464-001.jpg": {}, // TODO: source and license
  "models/paintings/DP-31527-001.jpg": {}, // TODO: source and license
  "models/paintings/rembrandt_aristotle.jpg": {}, // TODO: source and license
  "models/paintings/woman_painter_still_life.jpg": {}, // TODO: source and license
  "models/paintings/monet_water_lilies.jpg": {}, // TODO: source and license
  "models/paintings/vermeer_water_pitcher.jpg": {}, // TODO: source and license
  "models/paintings/turner_venice.jpg": {}, // TODO: source and license
};
