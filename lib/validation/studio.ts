import { z } from "zod";
import { AUDIO_EXTS, AUDIO_MAX_SECONDS } from "@/lib/audio";
import { INTRO_MAX, TRANSCRIPT_MAX } from "@/lib/limits";
import { CURRENCIES } from "@/lib/money";
import { MOST_PLACES, ROOM_SIZES, type RoomSize } from "@/lib/room";
import { UNITS } from "@/lib/units";
import { NOTE_MAX } from "./ai";
import { centimetres, hex, museumName, roomStyleSchema, slugSchema, tagsSchema, text, year } from "./onboarding";

/** Every field of an artwork, as the edit drawer sends it. */
export const artworkUpdateSchema = z.object({
  id: z.uuid(),
  title: text(200, "Keep the title under 200 characters."),
  year,
  medium: text(120, "Keep the medium under 120 characters."),
  width_cm: centimetres,
  height_cm: centimetres,
  story: text(5000, "Keep the story under 5,000 characters."),
  transcript: text(TRANSCRIPT_MAX, "Keep the transcript under 5,000 characters."),
  tags: tagsSchema,
  palette: z.array(hex, { error: "Colours are #rrggbb." }).max(8, "Up to 8 colours."),
  price: z
    .number({ error: "Use a price like 1200." })
    .min(0, "Prices start at zero.")
    .max(9_999_999_999, "That's beyond any price we can show.")
    .transform((v) => Math.round(v * 100) / 100)
    .nullable(),
  for_sale: z.boolean(),
  sold: z.boolean(),
});

/** The label step after an upload: what visitors read beside a piece, and its size. */
export const artworkLabelSchema = artworkUpdateSchema.pick({
  id: true,
  title: true,
  year: true,
  medium: true,
  width_cm: true,
  height_cm: true,
  tags: true,
});

export const idsSchema = z
  .array(z.uuid())
  .min(1, "Choose at least one piece.")
  .max(1000, "Delete fewer pieces at a time.")
  .transform((ids) => [...new Set(ids)]);

export const roomNameSchema = z.string().trim().min(1, "Give the room a name.").max(80, "Keep it under 80 characters.");

const roomSizeSchema = z.enum(ROOM_SIZES.map((r) => r.id) as [RoomSize, ...RoomSize[]], { error: "Choose a size." });

export const newRoomSchema = z.object({ name: roomNameSchema, size: roomSizeSchema.optional() });

/** A day of the calendar ("2027-01-03"); empty means none. */
const day = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(z.iso.date("Use a real date.").nullable())
  .nullable();


export const roomUpdateSchema = z.object({
  id: z.uuid(),
  name: roomNameSchema.optional(),
  /** null: the museum's room style. */
  style: roomStyleSchema.nullable().optional(),
  intro: text(INTRO_MAX, "Keep the introduction under 1,200 characters.").optional(),
});

/** When a room opens and closes, and what happens after. */
export const roomDatesSchema = z
  .object({ id: z.uuid(), opens_on: day, closes_on: day, keep_after: z.boolean() })
  .refine((v) => !v.opens_on || !v.closes_on || v.closes_on >= v.opens_on, {
    path: ["closes_on"],
    error: "The last day can't come before the first.",
  });

export const roomOrderSchema = z
  .array(z.uuid())
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, "Each room once.");

/** A room's walls: which piece hangs in which slot. */
export const layoutSchema = z
  .object({
    roomId: z.uuid(),
    slots: z
      .array(
        z.object({
          artwork_id: z.uuid(),
          wall_slot: z.int().min(0).max(MOST_PLACES - 1),
          /** Leave out to keep the piece's curator's note; null or "" clears it. */
          note: z
            .string()
            .trim()
            .max(NOTE_MAX, `Keep each note under ${NOTE_MAX} characters.`)
            .transform((v) => (v === "" ? null : v))
            .nullable()
            .optional(),
        }),
      )
      .max(MOST_PLACES),
    /** The room's new size, when it changes with the hang. */
    size: roomSizeSchema.optional(),
  })
  .superRefine(({ slots }, ctx) => {
    if (new Set(slots.map((s) => s.wall_slot)).size !== slots.length) {
      ctx.addIssue({ code: "custom", message: "Two pieces can't share a slot." });
    }
    if (new Set(slots.map((s) => s.artwork_id)).size !== slots.length) {
      ctx.addIssue({ code: "custom", message: "A piece hangs in one place per room." });
    }
  });

/** Empty means "don't show one". */
const contactEmail = z
  .string()
  .trim()
  .max(254, "That address is too long.")
  .transform((v) => (v === "" ? null : v.toLowerCase()))
  .pipe(z.email("Check the email address.").nullable())
  .nullable();

/** "rosa.art" is read as https://rosa.art; empty means none. */
const website = z
  .string()
  .trim()
  .max(2048, "That address is too long.")
  .transform((v) => (v === "" ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .pipe(
    z
      .url({ protocol: /^https?$/, hostname: /\./, error: "Check the web address." })
      .nullable(),
  )
  .nullable();

export const profileSchema = z.object({
  display_name: text(80, "Keep your name under 80 characters."),
  bio: text(2000, "Keep the bio under 2,000 characters."),
  contact_email: contactEmail.optional(),
  website: website.optional(),
});

/** An avatar the browser has just uploaded into the member's folder. */
/** A recording the browser has just uploaded for a piece: `file` is its name in the member's folder. */
export const artworkAudioSchema = z.object({
  id: z.uuid(),
  file: z.uuid(),
  ext: z.enum(AUDIO_EXTS, { error: "Use an MP3 or M4A recording." }),
  seconds: z
    .number()
    .min(0.5, "That recording is empty.")
    .max(AUDIO_MAX_SECONDS + 1, "Keep it under ten minutes.")
    .transform((s) => Math.min(AUDIO_MAX_SECONDS, Math.max(1, Math.round(s)))),
});

export const avatarSchema = z.object({ id: z.uuid(), ext: z.enum(["webp", "jpg"]) });

/** The settings form; a stand-in name is refused in updateMuseum only when it's new, so an old one never blocks saving a style. */
export const museumSettingsSchema = z.object({
  name: museumName,
  slug: slugSchema,
  room_style: roomStyleSchema,
  currency: z.enum(CURRENCIES.map((c) => c.code), { error: "Choose a currency." }),
  units: z.enum(UNITS, { error: "Choose centimetres or inches." }),
});

/** The switches in Settings, saved as they're flipped. */
export const museumSwitchSchema = z.union([
  z.object({ is_listed: z.boolean() }).strict(),
  z.object({ guest_signatures: z.boolean() }).strict(),
]);
