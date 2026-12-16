/**
 * Telling a museum's real name from a stand-in. Shared by the onboarding form,
 * the Server Actions that save the name, and the Studio home nudge.
 */

/** Words people type when they don't have a name yet. Compared after cleaning. */
const STAND_INS = new Set([
  "a", "abc", "asd", "asdf", "bar", "demo", "example", "foo", "foobar", "hello", "hi", "lorem ipsum",
  "museum", "my museum", "na", "n a", "name", "new museum", "none", "nothing", "placeholder", "qwerty",
  "sample", "temp", "test", "testing", "tmp", "todo", "unk", "unknown", "untitled", "xyz",
]);

/** "Unk's!" → "unk": lower case, the possessive and punctuation gone. */
function core(name: string) {
  return name
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/['’]s$/u, "")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A name visitors shouldn't see over the door: "test", "unk's", "asdf", "xxx",
 * "???", "a". Onboarding refuses these.
 */
export function isPlaceholderName(name: string) {
  const c = core(name);
  const letters = c.replace(/[^\p{L}]/gu, "");
  return letters.length < 2 || /^(.)\1+$/u.test(letters) || /^(asdf|qwer|zxcv)/.test(letters) || STAND_INS.has(c);
}

/**
 * A name that reads like it was filled in for the member rather than chosen:
 * a stand-in, a bare possessive ("Charaf's", "Charaf's Museum") or a user-name
 * with a run of digits ("charaf2322004"). Studio home suggests renaming these.
 */
export function looksGenerated(name: string) {
  const trimmed = name.trim();
  return (
    isPlaceholderName(trimmed) ||
    /^\p{L}+['’]s( museum)?$/iu.test(trimmed) ||
    /^[\p{L}._-]*\d{3,}[\p{L}\d._-]*$/u.test(trimmed)
  );
}

export const PLACEHOLDER_MESSAGE = "Give your museum a real name, the one visitors will see over the door.";
