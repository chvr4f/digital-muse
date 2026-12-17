"use server";

import { member, SIGNED_OUT, UNEXPECTED, type Result } from "@/lib/actions";
import { admireSchema } from "@/lib/validation/social";

export type AdmireResult = Result<{ admired: boolean; count: number }>;

/**
 * Admires a piece in an open museum, or takes the admire back. Who admires is the
 * signed-in member; the database refuses their own work, pieces not on a public
 * wall, and more than 60 admires an hour. Answers with the piece's real count.
 */
export async function toggleAdmire(input: unknown): Promise<AdmireResult> {
  const parsed = admireSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That piece can't be admired." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { artworkId, admire } = parsed.data;

  const { error } = admire
    ? await ctx.supabase.from("admires").insert({ artwork_id: artworkId })
    : await ctx.supabase.from("admires").delete().eq("artwork_id", artworkId).eq("user_id", ctx.userId);

  // already admired (another tab, a double click): that's the state they wanted
  if (error && error.code !== "23505") {
    if (error.message.includes("rate_limit:admires")) {
      return { ok: false, code: "rate_limit", error: "You've admired a lot this hour. Take a breath, then come back to it." };
    }
    if (error.code === "42501" || error.code === "23503") {
      return { ok: false, error: "This piece can't be admired." };
    }
    console.error("[admire]", error.code, error.message);
    return UNEXPECTED;
  }

  const { data } = await ctx.supabase.from("artworks").select("admire_count").eq("id", artworkId).maybeSingle();
  return { ok: true, admired: admire, count: data?.admire_count ?? 0 };
}
