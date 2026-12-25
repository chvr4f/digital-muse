"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, member, SIGNED_OUT, UNEXPECTED, type Result } from "@/lib/actions";
import { fileLetterSchema } from "@/lib/validation/contact";
import { moderateSchema } from "@/lib/validation/social";
import { uuidSchema } from "@/lib/validation/onboarding";

/**
 * An admin's decision on a reported thing. The database checks the admin flag
 * and does the work in one step: hide it (its open reports resolved as hidden),
 * dismiss its reports, or show a hidden thing again.
 */
export async function moderateReport(input: unknown): Promise<Result<{ resolved: number }>> {
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { target, targetId, action } = parsed.data;
  const { data, error } = await ctx.supabase.rpc("moderate", {
    p_target: target,
    p_target_id: targetId,
    p_action: action,
  });
  if (error) {
    if (error.message.includes("moderation:forbidden"))
      return { ok: false, error: "Only Muse's moderators can do this." };
    if (error.message.includes("moderation:not_found")) {
      return { ok: false, code: "not_found", error: "This has been deleted. Dismiss its reports instead." };
    }
    console.error("[admin] moderate", error.code, error.message);
    return UNEXPECTED;
  }
  revalidatePath("/admin/reports");
  revalidatePath("/museums");
  return { ok: true, resolved: data ?? 0 };
}

/** Marks a letter read, answered or put away. Row level security lets only admins. */
export async function fileLetter(input: unknown): Promise<Result> {
  const parsed = fileLetterSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase
    .from("contact_messages")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[admin] letter", error.code, error.message);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That letter is gone." };
  revalidatePath("/admin/letters");
  revalidatePath("/me");
  return { ok: true };
}

/** Deletes a letter for good. */
export async function deleteLetter(raw: unknown): Promise<Result> {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase.from("contact_messages").delete().eq("id", parsed.data).select("id");
  if (error) {
    console.error("[admin] delete letter", error.code, error.message);
    return UNEXPECTED;
  }
  if (!data.length) return { ok: false, code: "not_found", error: "That letter is gone." };
  revalidatePath("/admin/letters");
  return { ok: true };
}
