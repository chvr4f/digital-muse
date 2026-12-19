import { z } from "zod";
import { isPlaceholderName, PLACEHOLDER_MESSAGE } from "@/lib/museumName";
import { slugProblem } from "@/lib/slug";

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .superRefine((value, ctx) => {
    const problem = slugProblem(value);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

export const slugSchema = slug;

/** Any name the museums table accepts. */
export const museumName = z.string().trim().min(1, "Give your museum a name.").max(80, "Keep the name under 80 characters.");

/** A name chosen on purpose: onboarding turns away stand-ins like "test" or "unk's". */
export const museumNameSchema = z.object({
  name: museumName.refine((name) => !isPlaceholderName(name), PLACEHOLDER_MESSAGE),
  slug,
});

export const hex = z.string().regex(/^#[0-9a-f]{6}$/);

/** What the browser reports after uploading an image and its thumbnail. */
export const newArtworkSchema = z.object({
  id: z.uuid(),
  ext: z.enum(["webp", "jpg"]),
  thumbExt: z.enum(["webp", "jpg"]),
  width: z.int().min(1).max(20000),
  height: z.int().min(1).max(20000),
  title: z.string().trim().max(200).optional(),
  palette: z.array(hex).max(8).default([]),
});

/** Optional text: blank means "not set". */
export const text = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v))
    .nullable();

export const centimetres = z
  .number({ error: "Use a number of centimetres." })
  .positive("Use a size above zero.")
  .max(99999, "That's larger than any wall.")
  .transform((v) => Math.round(v * 10) / 10)
  .nullable();

export const year = z
  .int({ error: "Use a year like 2024." })
  .min(1, "Use a year like 2024.")
  .max(3000, "Use a year like 2024.")
  .nullable();

export const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(40, "Keep each tag under 40 characters."))
  .max(30, "Up to 30 tags.")
  .transform((tags) => [...new Set(tags)]);

/** The quick-details grid saves one or more fields at a time. */
export const artworkDetailsSchema = z.object({
  id: z.uuid(),
  title: text(200, "Keep the title under 200 characters.").optional(),
  year: year.optional(),
  medium: text(120, "Keep the medium under 120 characters.").optional(),
  width_cm: centimetres.optional(),
  height_cm: centimetres.optional(),
  tags: tagsSchema.optional(),
});

export const roomStyleSchema = z.enum(["classic_wood", "white_cube", "stone_hall", "dark_gallery"]);

export const stepSchema = z.int().min(1).max(7);

export const uuidSchema = z.uuid();
