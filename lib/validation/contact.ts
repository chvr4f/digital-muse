import { z } from "zod";
import { CONTACT_MAX, TOPIC_IDS } from "@/lib/contact";

/** A letter to Muse from the contact page. */
export const contactSchema = z.object({
  topic: z.enum(TOPIC_IDS, "Choose what it's about."),
  name: z.string().trim().min(1, "Add your name.").max(80, "Keep your name under 80 characters."),
  email: z.string().trim().toLowerCase().max(254, "That address is too long.").pipe(z.email("Check the email address.")),
  message: z.string().trim().min(1, "Write a few words.").max(CONTACT_MAX, "Keep it under 4,000 characters."),
  /** People don't see this field; robots fill it in. */
  website: z.string().max(2000).optional().default(""),
});

/** The back room files a letter. */
export const fileLetterSchema = z.object({ id: z.uuid(), status: z.enum(["new", "read", "answered", "archived"]) });
