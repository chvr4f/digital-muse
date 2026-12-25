"use server";

import { fieldIssues, member, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { guestMarks } from "@/lib/guests";
import { createAdminClient } from "@/lib/supabase/admin";
import { contactSchema } from "@/lib/validation/contact";

/** Keeps a letter to Muse for its moderators to read. Three a day per visitor; no account needed. */
export async function sendLetter(input: unknown): Promise<Result | (Failure & { fields?: Record<string, string> })> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const { topic, name, email, message, website } = parsed.data;
  if (website) return { ok: true };

  const admin = createAdminClient();
  const marks = await guestMarks("contact");
  if (!admin || !marks) return { ok: false, error: "Letters can't be sent just now. Try again later." };
  const ctx = await member();
  const { error } = await admin.rpc("send_contact", {
    // the function takes null for someone without an account; the generated types don't say so
    p_user: (ctx?.userId ?? null) as string,
    p_who: marks,
    p_topic: topic,
    p_name: name,
    p_email: email,
    p_message: message,
  });
  if (error) {
    if (error.message.includes("rate_limit:contact")) {
      return { ok: false, code: "rate_limit", error: "We have your letters from today. Write again tomorrow." };
    }
    if (error.code === "23514") return { ok: false, error: "Check your name and email address." };
    console.error("[contact]", error.code, error.message);
    return UNEXPECTED;
  }
  return { ok: true };
}
