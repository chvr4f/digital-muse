/**
 * Tidying what a model writes before a member sees it. Models are asked never to name
 * artists or famous works; this catches the best-known ones when they do anyway.
 */

const ARTISTS = [
  "monet", "van gogh", "picasso", "rembrandt", "vermeer", "da vinci", "leonardo", "michelangelo", "raphael",
  "caravaggio", "turner", "hokusai", "hiroshige", "klimt", "matisse", "cezanne", "cézanne", "renoir", "degas",
  "manet", "munch", "dali", "dalí", "kahlo", "warhol", "pollock", "rothko", "hopper", "o'keeffe", "okeeffe",
  "basquiat", "banksy", "magritte", "kandinsky", "mondrian", "seurat", "botticelli", "goya", "velazquez",
  "velázquez", "titian", "dürer", "durer", "bosch", "bruegel", "brueghel", "whistler", "sargent", "cassatt",
  "gauguin", "toulouse-lautrec", "modigliani", "chagall", "miró", "escher", "haring", "hockney", "kusama",
  "koons", "hirst", "schiele", "wyeth", "rockwell", "lichtenstein", "rubens", "el greco", "friedrich",
  "pissarro", "sisley", "morisot", "bonnard", "vuillard", "hammershøi", "hammershoi", "richter", "twombly",
];

/** Only kept out of titles: as subjects ("water lilies") they're fine. */
const WORKS = [
  "mona lisa", "starry night", "water lilies", "the scream", "pearl earring", "nighthawks", "guernica",
  "sunflowers", "the kiss", "great wave", "birth of venus", "last supper", "persistence of memory",
  "american gothic", "night watch", "impression, sunrise", "son of man",
];

const wordsRe = (list: string[]) =>
  new RegExp(`(^|[^\\p{L}])(${list.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=$|[^\\p{L}])`, "iu");
const ARTISTS_RE = wordsRe(ARTISTS);
const WORKS_RE = wordsRe(WORKS);

export function namesSomeoneFamous(text: string): boolean {
  return ARTISTS_RE.test(text);
}

function namesFamousWork(text: string): boolean {
  return WORKS_RE.test(text);
}

/** One line: no line breaks, no wrapping quotes or markdown, single spaces. */
export function oneLine(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[*_`#]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'“”‘’«»]+|["'“”‘’«»]+$/g, "")
    .trim();
}

const LINKISH = /https?:|www\.|<[a-z/]|\.(com|net|org|io)\b/i;

export function cleanTitle(raw: string): string | null {
  const title = oneLine(raw).replace(/[.。]+$/, "");
  const words = title.split(" ").filter(Boolean).length;
  if (!title || title.length > 80 || words > 8 || namesSomeoneFamous(title) || namesFamousWork(title) || LINKISH.test(title)) {
    return null;
  }
  return title;
}

/** "oil on Canvas (Procreate)" → "Oil on canvas" */
export function cleanMedium(raw: string): string | null {
  const medium = oneLine(raw).replace(/\s*\([^)]*\)/g, "").replace(/[.。]+$/, "").trim().toLowerCase();
  if (!medium || medium.length > 60 || namesSomeoneFamous(medium) || LINKISH.test(medium)) return null;
  return medium[0].toUpperCase() + medium.slice(1);
}

/** Lowercase, one or two words, no repeats, none already on the piece; at most `max`. */
export function cleanTags(raw: string[], max = 6, existing: string[] = []): string[] {
  const seen = new Set(existing.map((t) => t.toLowerCase()));
  const tags: string[] = [];
  for (const value of raw) {
    const tag = oneLine(String(value)).toLowerCase().replace(/^#/, "").replace(/[^\p{L}\p{N}' -]/gu, "").replace(/\s+/g, " ").trim();
    if (tag.length < 2 || tag.length > 30 || tag.split(" ").length > 3) continue;
    if (seen.has(tag) || namesSomeoneFamous(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length === max) break;
  }
  return tags;
}

/** A wall note: one sentence, capitalised and closed with a full stop, cut at a word if it runs long; null if unusable. */
export function cleanNote(raw: string, max = 160): string | null {
  let note = oneLine(raw);
  if (note.length < 8 || namesSomeoneFamous(note) || LINKISH.test(note)) return null;
  note = note[0].toUpperCase() + note.slice(1);
  if (note.length > max) {
    const cut = note.slice(0, max - 1);
    note = `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).replace(/[,;:\s]+$/, "")}…`;
  } else if (!/[.!?…]$/.test(note)) {
    note = `${note.replace(/[,;:\s]+$/, "")}.`;
  }
  return note;
}

/** A theme's name: a few words, title-cased first letter. */
export function cleanThemeName(raw: string): string | null {
  const name = oneLine(raw).replace(/[.:]+$/, "");
  if (!name || name.length > 32 || name.split(" ").length > 4 || namesSomeoneFamous(name) || LINKISH.test(name)) return null;
  return name[0].toUpperCase() + name.slice(1);
}

/**
 * A room's introduction: a short paragraph of whole sentences. Any sentence that names
 * someone famous or carries a link is left out; null if too little is left.
 */
export function cleanIntro(raw: string, max = 600): string | null {
  // a sentence ends where a space follows, so "www.example.com" stays in one piece (and goes)
  const sentences = oneLine(raw).split(/(?<=[.!?…]["”’)]*)\s+/).filter((s) => /[.!?…]["”’)]*$/.test(s));
  let intro = "";
  for (const sentence of sentences) {
    if (namesSomeoneFamous(sentence) || LINKISH.test(sentence)) continue;
    const next = `${intro} ${sentence.trim()}`.trim();
    if (next.length > max) break;
    intro = next;
  }
  return intro.length >= 40 ? intro[0].toUpperCase() + intro.slice(1) : null;
}
