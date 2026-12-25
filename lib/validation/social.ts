import { z } from "zod";
import { ENQUIRY_MAX, GUEST_NAME_MAX } from "@/lib/limits";

/** Admire a piece, or take the admire back. The count always comes back from the database. */
export const admireSchema = z.object({
  artworkId: z.uuid(),
  admire: z.boolean(),
});

// links the guestbook leaves out: addresses with a scheme or www, bare domains on common endings, emails
const LINK = /\b(?:https?:\/\/|www\.)\S*/gi;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const DOMAIN =
  /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|app|art|xyz|info|biz|shop|site|online|store|link|click|top|gg|tv|ly|ru|cn|uk|de|fr|nl)\b(?:\/\S*)?/gi;
// control characters, zero-width and direction marks (they can disguise text)
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/**
 * Guestbook text as plain words: markup, links, emails and invisible characters
 * out; spaces and blank lines tidied. The database refuses links and markup too.
 */
export function plainText(input: string) {
  return input
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/<(?=[a-z!/?])/gi, "") // a tag that never closed
    .replace(LINK, "")
    .replace(EMAIL, "")
    .replace(DOMAIN, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Sign a guestbook. The text is cleaned on the server before it's checked or saved. */
export const guestbookSchema = z.object({
  museumId: z.uuid(),
  body: z.string().max(4000, "Keep it to 500 characters."),
});

/** The next page of a guestbook, older than `before`. */
export const guestbookPageSchema = z.object({
  museumId: z.uuid(),
  before: z.iso.datetime({ offset: true }),
});

/** Report something visitors can see: a guestbook entry, an artwork, a museum. */
export const reportSchema = z.object({
  target: z.enum(["guestbook", "artwork", "museum"]),
  targetId: z.uuid(),
  reason: z.enum(["spam", "offensive", "rights", "other"]),
  details: z.string().trim().max(500, "Keep the details to 500 characters.").optional().default(""),
});

/** Hide an entry from the museum, or show it again (the museum's owner only). */
export const hideEntrySchema = z.object({
  entryId: z.uuid(),
  hidden: z.boolean(),
});

/** Follow an artist (the member behind an open museum), or stop. */
export const followSchema = z.object({
  artistId: z.uuid(),
  follow: z.boolean(),
});

/** Mark notifications read, up to the newest one the member was shown. */
export const markReadSchema = z.object({
  upTo: z.iso.datetime({ offset: true }),
});

/** An admin's decision on a reported thing: hide it, dismiss its reports, or show it again. */
export const moderateSchema = z.object({
  target: z.enum(["guestbook", "artwork", "museum"]),
  targetId: z.uuid(),
  action: z.enum(["hide", "dismiss", "restore"]),
});

/** A field people never see: only a robot fills it in. */
const trap = z.string().max(200).optional().default("");

/** Sign a guestbook without an account. The words are cleaned on the server, and the artist lets them in. */
export const guestSignSchema = z.object({
  museumId: z.uuid(),
  name: z.string().trim().min(1, "Add your name.").max(GUEST_NAME_MAX, `Keep your name under ${GUEST_NAME_MAX} characters.`),
  body: z.string().max(4000, "Keep it to 500 characters."),
  website: trap,
});

/** Write to an artist, about a piece or in general. */
export const enquirySchema = z.object({
  museumId: z.uuid(),
  artworkId: z.uuid().nullable(),
  name: z.string().trim().min(1, "Add your name.").max(80, "Keep your name under 80 characters."),
  email: z.string().trim().toLowerCase().max(254, "That address is too long.").pipe(z.email("Check the email address.")),
  message: z.string().trim().min(1, "Write a few words.").max(ENQUIRY_MAX, "Keep it under 2,000 characters."),
  website: trap,
});
