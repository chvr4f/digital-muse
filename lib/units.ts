/** How a museum gives sizes. The database always keeps centimetres. */
export const UNITS = ["cm", "in"] as const;
export type Units = (typeof UNITS)[number];

export const isUnits = (value: unknown): value is Units => UNITS.some((u) => u === value);

const CM_PER_INCH = 2.54;

/** Centimetres as a number in the museum's units, to one decimal. */
export const fromCm = (cm: number, units: Units) => Math.round((units === "in" ? cm / CM_PER_INCH : cm) * 10) / 10;

/** A number typed in the museum's units, in centimetres (to the hundredth, so inches come back as typed). */
export const toCm = (value: number, units: Units) => Math.round((units === "in" ? value * CM_PER_INCH : value) * 100) / 100;

const tidy = (n: number) => String(Math.round(n * 10) / 10);

/** "120 × 90 cm" or "47.2 × 35.4 in"; whole centimetres, inches to one decimal. Null unless both sides are known. */
export function sizeLine(widthCm: number | null, heightCm: number | null, units: Units): string | null {
  if (!widthCm || !heightCm) return null;
  const say = (cm: number) => (units === "in" ? tidy(cm / CM_PER_INCH) : String(Math.round(cm)));
  return `${say(widthCm)} × ${say(heightCm)} ${units}`;
}

/** A stored size as the text of a form field, in the museum's units. */
export const sizeText = (cm: number | null, units: Units) => (cm === null ? "" : String(fromCm(cm, units)));

/**
 * What was typed in a size field, in centimetres: null for blank, NaN for anything that isn't a number.
 * A field nobody touched gives back the stored size itself, so switching units never nudges it.
 */
export function readSize(raw: string, storedCm: number | null, units: Units): number | null {
  if (raw === sizeText(storedCm, units)) return storedCm;
  const typed = raw.trim().replace(",", ".");
  return typed === "" ? null : toCm(Number(typed), units);
}
