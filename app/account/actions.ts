"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fieldIssues, member, SIGNED_OUT, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { getCurrentUser } from "@/lib/dal";
import { SITE_URL } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkPassword } from "@/lib/supabase/password";
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema } from "@/lib/validation/auth";
import { text } from "@/lib/validation/onboarding";

type FieldFailure = Failure & { fields?: Record<string, string> };

const LATER: Failure = { ok: false, code: "rate_limit", error: "Too many attempts. Wait a few minutes, then try again." };
const wrongPassword = { ok: false as const, error: "That isn't your current password.", fields: { current: "That isn't your current password." } };

/** Asks for the current password again before anything that could lock the member out. */
async function confirmWithPassword(email: string, password: string): Promise<FieldFailure | null> {
  if (!password) return { ok: false, error: "Enter your current password.", fields: { current: "Enter your current password." } };
  const answer = await checkPassword(email, password);
  return answer === "right" ? null : answer === "wrong" ? wrongPassword : LATER;
}

/** Sets a new password and signs out every other device. */
export async function changePassword(input: unknown): Promise<Result | FieldFailure> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const [ctx, user] = await Promise.all([member(), getCurrentUser()]);
  if (!ctx || !user?.email) return SIGNED_OUT;
  const refused = await confirmWithPassword(user.email, parsed.data.current);
  if (refused) return refused;

  const { error } = await ctx.supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return { ok: false, error: "Choose a different password.", fields: { password: "That's the password you already have." } };
    }
    if (error.code === "weak_password") {
      return { ok: false, error: "Choose a stronger password.", fields: { password: "Choose a stronger one: longer, and harder to guess." } };
    }
    console.error("[account] password", error.code, error.message);
    return UNEXPECTED;
  }
  await ctx.supabase.auth.signOut({ scope: "others" });
  return { ok: true };
}

/** Starts moving the account to another address: a link goes to both, and nothing changes until both are opened. */
export async function changeEmail(input: unknown): Promise<Result<{ email: string }> | FieldFailure> {
  const parsed = changeEmailSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const [ctx, user] = await Promise.all([member(), getCurrentUser()]);
  if (!ctx || !user?.email) return SIGNED_OUT;
  const { email, current } = parsed.data;
  if (email === user.email) return { ok: false, error: "That's your address already.", fields: { email: "That's your address already." } };
  const refused = await confirmWithPassword(user.email, current);
  if (refused) return refused;

  const h = await headers();
  const back = new URL("/auth/callback", h.get("origin") ?? SITE_URL.origin);
  back.searchParams.set("next", "/account");
  back.searchParams.set("via", "email");
  const { error } = await ctx.supabase.auth.updateUser({ email }, { emailRedirectTo: back.toString() });
  if (error) {
    if (error.code === "email_exists") {
      return { ok: false, error: "That address can't be used.", fields: { email: "Another account already uses that address." } };
    }
    if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") return LATER;
    if (error.code === "email_address_invalid") {
      return { ok: false, error: "That address can't be used.", fields: { email: "That address can't receive mail." } };
    }
    console.error("[account] email", error.code, error.message);
    return UNEXPECTED;
  }
  return { ok: true, email };
}

/** A collector's name, as artists see it in a guestbook. (Artists have the whole profile in the Studio.) */
export async function changeName(input: unknown): Promise<Result<{ name: string | null }> | FieldFailure> {
  const parsed = z.object({ name: text(80, "Keep your name under 80 characters.") }).safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase
    .from("profiles")
    .update({ display_name: parsed.data.name })
    .eq("id", ctx.userId)
    .select("display_name")
    .single();
  if (error) {
    console.error("[account] name", error.code, error.message);
    return UNEXPECTED;
  }
  revalidatePath("/me");
  return { ok: true, name: data.display_name };
}

/** Every file a member has in a bucket: theirs all sit under their own folder. */
async function filesOf(admin: NonNullable<ReturnType<typeof createAdminClient>>, bucket: string, folder: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) {
      // folders have no id
      if (item.id === null) paths.push(...(await filesOf(admin, bucket, `${folder}/${item.name}`)));
      else paths.push(`${folder}/${item.name}`);
    }
    if (data.length < 1000) return paths;
  }
}

/**
 * Closes the account for good: the museum, its pieces and their files, guestbook entries,
 * follows and admires all go. The member types their own email, and their password if they
 * have one.
 */
export async function deleteAccount(input: unknown): Promise<Result | FieldFailure> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const [ctx, user] = await Promise.all([member(), getCurrentUser()]);
  if (!ctx || !user?.email) return SIGNED_OUT;
  if (parsed.data.typed !== user.email.toLowerCase()) {
    return { ok: false, error: "That isn't your email address.", fields: { typed: "Type your own email address, exactly." } };
  }
  if (user.hasPassword) {
    const refused = await confirmWithPassword(user.email, parsed.data.current);
    if (refused) return refused;
  }

  const admin = createAdminClient();
  if (!admin) {
    console.error("[account] delete: SUPABASE_SECRET_KEY isn't set");
    return UNEXPECTED;
  }
  // list the files first: once the account is gone nothing else says which were its own
  let files: Record<string, string[]> = {};
  try {
    const { data: buckets, error } = await admin.storage.listBuckets();
    if (error) throw error;
    files = Object.fromEntries(await Promise.all(buckets.map(async (b) => [b.id, await filesOf(admin, b.id, ctx.userId)] as const)));
  } catch (error) {
    console.error("[account] delete: listing files", error);
    return UNEXPECTED;
  }
  // the rows go with the account (every table refers to it, on delete cascade)
  const { error } = await admin.auth.admin.deleteUser(ctx.userId);
  if (error) {
    console.error("[account] delete", error.code, error.message);
    return UNEXPECTED;
  }
  for (const [bucket, paths] of Object.entries(files)) {
    for (let i = 0; i < paths.length; i += 500) {
      const { error: left } = await admin.storage.from(bucket).remove(paths.slice(i, i + 500));
      if (left) console.error("[account] delete: files left behind", bucket, ctx.userId, left.message);
    }
  }
  await ctx.supabase.auth.signOut({ scope: "local" });
  redirect("/login?notice=closed");
}
