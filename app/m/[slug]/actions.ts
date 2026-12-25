"use server";

import { fieldIssues, firstIssue, member, SIGNED_OUT, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { guestMarks } from "@/lib/guests";
import { createAdminClient } from "@/lib/supabase/admin";
import { ENTRY_COLUMNS, visibleEntries, withAuthors } from "@/lib/guestbook";
import { REPORT_REASONS } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { GUESTBOOK_MAX } from "@/lib/limits";
import {
  admireSchema,
  enquirySchema,
  followSchema,
  guestbookPageSchema,
  guestbookSchema,
  guestSignSchema,
  plainText,
  reportSchema,
} from "@/lib/validation/social";
import type { GuestbookEntry, GuestbookPage } from "@/components/museum/types";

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

// ———————————————— following ————————————————

export type FollowResult = Result<{ following: boolean; count: number }>;

/**
 * Follows the artist behind an open museum, or stops. The follower is the
 * signed-in member; the database refuses closed museums, following yourself and
 * more than 30 follows an hour. Answers with the museum's real follower count.
 */
export async function toggleFollow(input: unknown): Promise<FollowResult> {
  const parsed = followSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "This museum can't be followed." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { artistId, follow } = parsed.data;
  if (artistId === ctx.userId) return { ok: false, error: "This is your own museum." };

  const { error } = follow
    ? await ctx.supabase.from("follows").insert({ artist_id: artistId })
    : await ctx.supabase.from("follows").delete().eq("artist_id", artistId).eq("follower_id", ctx.userId);

  // already following (another tab, a double click): that's the state they wanted
  if (error && error.code !== "23505") {
    if (error.message.includes("rate_limit:follows")) {
      return { ok: false, code: "rate_limit", error: "You've followed a lot of museums this hour. Try again a little later." };
    }
    if (error.code === "42501" || error.code === "23503" || error.code === "23514") {
      return { ok: false, error: "This museum can't be followed right now." };
    }
    console.error("[follow]", error.code, error.message);
    return UNEXPECTED;
  }

  const { data } = await ctx.supabase.from("museums").select("follower_count").eq("owner_id", artistId).maybeSingle();
  return { ok: true, following: follow, count: data?.follower_count ?? 0 };
}

// ———————————————— the guestbook ————————————————

export type SignResult = Result<{ entry: GuestbookEntry; trimmed: boolean }>;

/**
 * Signs an open museum's guestbook as the signed-in member. The text is made
 * plain here (links, emails and markup left out); the database checks it again
 * and keeps the limits: one entry per museum every 10 minutes, 5 an hour.
 */
export async function signGuestbook(input: unknown): Promise<SignResult> {
  const parsed = guestbookSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const body = plainText(parsed.data.body);
  if (!body) {
    return { ok: false, field: "body", error: "Write a few words. Links and code are left out of the guestbook." };
  }
  if (body.length > GUESTBOOK_MAX) return { ok: false, field: "body", error: "Keep it to 500 characters." };

  const { data, error } = await ctx.supabase
    .from("guestbook_entries")
    .insert({ museum_id: parsed.data.museumId, body })
    .select(ENTRY_COLUMNS)
    .single();
  if (error || !data) {
    const message = error?.message ?? "";
    if (message.includes("rate_limit:guestbook_museum")) {
      return { ok: false, code: "rate_limit", error: "You signed this guestbook a few minutes ago. You can write again in ten minutes." };
    }
    if (message.includes("rate_limit:guestbook")) {
      return { ok: false, code: "rate_limit", error: "You've signed five guestbooks this hour. Come back a little later." };
    }
    if (error?.code === "42501" || error?.code === "23503") return { ok: false, error: "This guestbook is closed right now." };
    if (error?.code === "23514") {
      return { ok: false, field: "body", error: "Write a few words. Links and code are left out of the guestbook." };
    }
    console.error("[guestbook]", error?.code, message);
    return UNEXPECTED;
  }

  const [named] = await withAuthors(ctx.supabase, [data]);
  return { ok: true, entry: named.entry, trimmed: body !== parsed.data.body.trim() };
}

/**
 * Signs a guestbook without an account. The entry waits until the artist lets it in; the
 * database keeps guests to two a day per museum. A filled-in trap field gets the same
 * thanks, and nothing is kept.
 */
export async function signAsGuest(input: unknown): Promise<Result<{ trimmed: boolean }>> {
  const parsed = guestSignSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  if (parsed.data.website) return { ok: true, trimmed: false };

  const body = plainText(parsed.data.body);
  const name = plainText(parsed.data.name).replace(/\n/g, " ");
  if (!name) return { ok: false, field: "name", error: "Add your name, in plain words." };
  if (!body) return { ok: false, field: "body", error: "Write a few words. Links and code are left out of the guestbook." };
  if (body.length > GUESTBOOK_MAX) return { ok: false, field: "body", error: "Keep it to 500 characters." };

  const admin = createAdminClient();
  const marks = await guestMarks(parsed.data.museumId);
  if (!admin || !marks) return { ok: false, error: "Guests can't sign just now. Members still can." };
  const { error } = await admin.rpc("sign_as_guest", { p_museum: parsed.data.museumId, p_who: marks, p_name: name, p_body: body });
  if (error) {
    if (error.message.includes("rate_limit:guestbook")) {
      return { ok: false, code: "rate_limit", error: "You've signed this guestbook twice today. Come back tomorrow." };
    }
    if (error.message.includes("guestbook:full")) {
      return { ok: false, error: "A lot of guests are waiting to be let in. Try again in a day or two." };
    }
    if (error.message.includes("guestbook:closed")) return { ok: false, error: "This guestbook is for members only right now." };
    if (error.code === "23514") return { ok: false, field: "body", error: "Write a few words. Links and code are left out of the guestbook." };
    console.error("[guest signature]", error.code, error.message);
    return UNEXPECTED;
  }
  return { ok: true, trimmed: body !== parsed.data.body.trim() };
}

// ———————————————— enquiries ————————————————

/** Writes to the artist from their museum (Patron). It lands in their Studio; five a day per visitor. */
export async function sendEnquiry(input: unknown): Promise<Result | (Failure & { fields?: Record<string, string> })> {
  const parsed = enquirySchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const { museumId, artworkId, name, email, message, website } = parsed.data;
  if (website) return { ok: true };

  const admin = createAdminClient();
  const marks = await guestMarks("enquiry");
  if (!admin || !marks) return { ok: false, error: "Messages can't be sent just now. Try again later." };
  const ctx = await member();
  const { error } = await admin.rpc("send_enquiry", {
    p_museum: museumId,
    // the function takes null for "about the museum"; the generated types don't say so
    p_artwork: artworkId as string,
    p_user: (ctx?.userId ?? null) as string,
    p_who: marks,
    p_name: name,
    p_email: email,
    p_message: message,
  });
  if (error) {
    if (error.message.includes("rate_limit:enquiry")) {
      return { ok: false, code: "rate_limit", error: "That's enough messages for one day. Try again tomorrow." };
    }
    if (error.message.includes("enquiry:closed")) return { ok: false, error: "The artist isn't taking messages here right now." };
    if (error.code === "23514") return { ok: false, error: "Check your name and email address." };
    console.error("[enquiry]", error.code, error.message);
    return UNEXPECTED;
  }
  return { ok: true };
}

/** Older entries of an open guestbook (anyone may read them). */
export async function moreGuestbook(input: unknown): Promise<Result<GuestbookPage>> {
  const parsed = guestbookPageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Couldn't load more entries." };
  const supabase = await createClient();
  const page = await visibleEntries(supabase, parsed.data.museumId, parsed.data.before);
  return { ok: true, ...page };
}

// ———————————————— reports ————————————————

/**
 * Reports something visitors can see to the moderators. One open report per
 * member per thing (a second is taken as the first), 10 an hour.
 */
export async function reportContent(input: unknown): Promise<Result> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { target, targetId, reason, details } = parsed.data;
  const text = plainText(details);
  const label = REPORT_REASONS.find((r) => r.value === reason)?.label ?? reason;

  const { error } = await ctx.supabase.from("reports").insert({
    target_type: target,
    target_id: targetId,
    reason: text ? `${label}: ${text}` : label,
  });
  // already reported and still open: that's what they wanted
  if (error && error.code !== "23505") {
    if (error.message.includes("rate_limit:reports")) {
      return { ok: false, code: "rate_limit", error: "You've sent a lot of reports this hour. Try again a little later." };
    }
    if (error.message.includes("report:not_found")) return { ok: false, code: "not_found", error: "This is no longer on show." };
    console.error("[report]", error.code, error.message);
    return UNEXPECTED;
  }
  return { ok: true };
}
