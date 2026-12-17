"use server";

import { member, SIGNED_OUT, type Result } from "@/lib/actions";
import { listNotifications, markRead } from "@/lib/notifications";
import type { Notice } from "@/lib/notices";
import { markReadSchema } from "@/lib/validation/social";

/**
 * The bell opens: the member's latest notifications, as they were (unread ones
 * marked so), and from now on all of those and anything older count as read.
 */
export async function openNotifications(): Promise<Result<{ notices: Notice[] }>> {
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const notices = await listNotifications(ctx.supabase, ctx.userId);
  const newest = notices[0]?.at;
  if (newest && notices.some((n) => n.unread)) {
    const { error } = await markRead(ctx.supabase, ctx.userId, newest);
    if (error) console.error("[notifications]", error.code, error.message);
  }
  return { ok: true, notices };
}

/** /me was opened: what it showed counts as read. */
export async function markNotificationsRead(input: unknown): Promise<Result> {
  const parsed = markReadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Couldn't mark your notifications as read." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { error } = await markRead(ctx.supabase, ctx.userId, parsed.data.upTo);
  if (error) {
    console.error("[notifications]", error.code, error.message);
    return { ok: false, error: "Couldn't mark your notifications as read." };
  }
  return { ok: true };
}
