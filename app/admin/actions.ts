"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, member, SIGNED_OUT, UNEXPECTED, type Result } from "@/lib/actions";
import { moderateSchema } from "@/lib/validation/social";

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
  return { ok: true, resolved: data ?? 0 };
}
