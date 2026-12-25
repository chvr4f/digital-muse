import { ROOM_SHAPES, pickSlots } from "@/lib/room";
import type { PublicGuestbook, PublicMuseum, PublicPiece } from "@/components/museum/types";

/**
 * The demo exhibition at /demo: the real museum viewer, over works that ship with
 * the site instead of a member's uploads, so it's open before anyone has joined.
 *
 * Every picture is from The Metropolitan Museum of Art's Open Access collection
 * (public domain, CC0). Titles, dates, media and sizes are the museum's own.
 */
export const DEMO_PATH = "/demo";

type DemoWork = {
  file: string;
  title: string;
  by: string;
  date: string;
  medium: string;
  /** width × height, in cm */
  cm: [number, number];
  aspect: number;
  story: string;
  /** The object's page on metmuseum.org. */
  met: number;
};

const WEATHER: DemoWork[] = [
  {
    file: "turner-venice.webp",
    title: "Venice, from the Porch of Madonna della Salute",
    by: "Joseph Mallord William Turner",
    date: "ca. 1835",
    medium: "Oil on canvas",
    cm: [122.2, 91.4],
    aspect: 1.341,
    story:
      "The Grand Canal, seen from the steps of the Salute. Turner gives water, stone and sky the same light, so the city seems to float between them.",
    met: 437853,
  },
  {
    file: "hokusai-great-wave.webp",
    title: "Under the Wave off Kanagawa",
    by: "Katsushika Hokusai",
    date: "ca. 1830–32",
    medium: "Woodblock print; ink and color on paper",
    cm: [37.9, 25.7],
    aspect: 1.488,
    story:
      "Three boats ride a swell that is about to break over them. The small white peak in the trough is Mount Fuji, the subject of the whole series.",
    met: 45434,
  },
  {
    file: "van-gogh-wheat-field.webp",
    title: "Wheat Field with Cypresses",
    by: "Vincent van Gogh",
    date: "1889",
    medium: "Oil on canvas",
    cm: [93.4, 73.2],
    aspect: 1.274,
    story:
      "Painted in the summer of 1889, while Van Gogh was staying at the asylum in Saint-Rémy. The paint is thick enough to cast small shadows of its own.",
    met: 436535,
  },
  {
    file: "homer-gulf-stream.webp",
    title: "The Gulf Stream",
    by: "Winslow Homer",
    date: "1899; reworked by 1906",
    medium: "Oil on canvas",
    cm: [124.8, 71.4],
    aspect: 1.628,
    story:
      "A man alone on a broken boat, sharks below and a waterspout on the horizon. Look far to the left for the ship that may or may not have seen him.",
    met: 11122,
  },
  {
    file: "gifford-gorge.webp",
    title: "A Gorge in the Mountains (Kauterskill Clove)",
    by: "Sanford Robinson Gifford",
    date: "1862",
    medium: "Oil on canvas",
    cm: [101.3, 121.9],
    aspect: 0.834,
    story: "A valley in the Catskills, nearly dissolved by the sun. Gifford makes the haze his subject and lets the land come second.",
    met: 10946,
  },
];

const INDOORS: DemoWork[] = [
  {
    file: "vermeer-water-pitcher.webp",
    title: "Young Woman with a Water Pitcher",
    by: "Johannes Vermeer",
    date: "ca. 1662",
    medium: "Oil on canvas",
    cm: [40.6, 45.7],
    aspect: 0.889,
    story:
      "One hand on the window, the other on the pitcher, and daylight across the wall between them. Almost nothing happens, and it holds still for as long as you look.",
    met: 437881,
  },
  {
    file: "cezanne-apples.webp",
    title: "Still Life with Apples and a Pot of Primroses",
    by: "Paul Cézanne",
    date: "ca. 1890",
    medium: "Oil on canvas",
    cm: [92.4, 73],
    aspect: 1.26,
    story: "Apples, a folded cloth and a potted primrose, arranged until nothing sits quite level. The painting once belonged to Claude Monet.",
    met: 435882,
  },
  {
    file: "villers-young-woman.webp",
    title: "Marie Joséphine Charlotte du Val d'Ognes",
    by: "Marie Denise Villers",
    date: "1801",
    medium: "Oil on canvas",
    cm: [128.6, 161.3],
    aspect: 0.8,
    story:
      "A young woman at her drawing board, lit from the window behind her. For a long time the portrait was thought to be by Jacques-Louis David.",
    met: 437903,
  },
  {
    file: "degas-woman-flowers.webp",
    title: "A Woman Seated beside a Vase of Flowers",
    by: "Edgar Degas",
    date: "1865",
    medium: "Oil on canvas",
    cm: [92.7, 73.7],
    aspect: 1.247,
    story: "The flowers take the middle of the canvas. The sitter is pushed to its edge, looking at something we can't see.",
    met: 436121,
  },
  {
    file: "rembrandt-aristotle.webp",
    title: "Aristotle with a Bust of Homer",
    by: "Rembrandt van Rijn",
    date: "1653",
    medium: "Oil on canvas",
    cm: [136.5, 143.5],
    aspect: 0.948,
    story:
      "The philosopher rests a hand on the poet's head and looks past it. The gold chain is often read as a gift from his pupil, Alexander the Great.",
    met: 437394,
  },
];

/** Each room is a gallery: three on the back wall, one on either side, in tour order. */
const PLACES = pickSlots(WEATHER.length, [], ROOM_SHAPES.gallery);

const hang = (works: DemoWork[]): PublicPiece[] =>
  works.map((w, i) => ({
    id: w.file.replace(/\.webp$/, ""),
    url: `/demo/${w.file}`,
    thumbUrl: null,
    aspect: w.aspect,
    slot: PLACES[i],
    widthCm: w.cm[0],
    heightCm: w.cm[1],
    title: w.title,
    year: null,
    credit: `${w.by}, ${w.date}`,
    medium: w.medium,
    story: w.story,
    note: null,
    forSale: false,
    price: null,
    sold: false,
    admireCount: 0,
  }));

export const DEMO_MUSEUM: PublicMuseum = {
  id: "demo",
  artistId: "demo",
  name: "Demo exhibition",
  slug: "demo",
  style: "white_cube",
  artist: {
    name: "The Open Collection",
    bio: "Ten public-domain works from The Metropolitan Museum of Art, hung the way yours would be. Open any piece to read its label.",
    avatarUrl: null,
    email: null,
    website: null,
  },
  rooms: [
    {
      id: "demo-weather",
      name: "Weather",
      style: "white_cube",
      size: "gallery",
      intro: "Five skies, five kinds of trouble. Water, wind and haze do the work here, and the people in the pictures have to manage.",
      opensOn: null,
      closesOn: null,
      pieces: hang(WEATHER),
    },
    {
      id: "demo-indoors",
      name: "Indoors",
      style: "dark_gallery",
      size: "gallery",
      intro: "Out of the weather. One window, one table, one person thinking: five painters let a room do the talking.",
      opensOn: null,
      closesOn: null,
      pieces: hang(INDOORS),
    },
  ],
  coming: [],
  past: [],
  only: null,
  currency: "USD",
  units: "cm",
  takesEnquiries: false,
  guestsSign: false,
  followerCount: 0,
  preview: false,
  hidden: false,
  demo: true,
};

export const DEMO_GUESTBOOK: PublicGuestbook = { entries: [], more: false, total: 0 };

/** For /credits: where each demo picture comes from. */
export const DEMO_CREDITS = [...WEATHER, ...INDOORS].map((w) => ({
  file: `demo/${w.file}`,
  title: w.title,
  byline: `${w.by}, ${w.date}`,
  aspect: w.aspect,
  source: `https://www.metmuseum.org/art/collection/search/${w.met}`,
}));
