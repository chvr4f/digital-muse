import { z } from "zod";

/** Where to go after signing in: only same-site paths, never `//host` or a full URL. */
export function safeNext(value: unknown, fallback = "/studio") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}

const email = z.email("Enter a valid email address.").trim().toLowerCase().max(254);

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(72),
  next: z.string().optional(),
});

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Tell us what to call you.")
    .max(80, "Keep your name under 80 characters."),
  email,
  // Supabase hashes passwords with bcrypt, which reads at most 72 bytes.
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Keep your password under 72 characters."),
  plan: z.enum(["resident", "curator", "patron"]).catch("resident"),
  billing: z.enum(["monthly", "yearly"]).catch("monthly"),
});

/** A visitor's account ("collector"): no museum, no onboarding. `next` is where they were (a museum, usually). */
export const joinSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Tell us what to call you.")
    .max(80, "Keep your name under 80 characters."),
  email,
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Keep your password under 72 characters."),
  next: z.string().optional(),
});

export const resendSchema = z.object({ email, next: z.string().optional() });

export const oauthSchema = z.object({
  next: z.string().optional(),
  plan: z.enum(["resident", "curator", "patron"]).optional().catch(undefined),
});

/** Field errors as the forms show them: the first message per field. */
export function fieldErrors(error: z.ZodError) {
  const flat = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.fromEntries(
    Object.entries(flat).flatMap(([field, messages]) => (messages?.[0] ? [[field, messages[0]]] : [])),
  ) as Record<string, string>;
}
