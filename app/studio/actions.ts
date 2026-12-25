"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { fieldIssues, firstIssue, member, SIGNED_OUT, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { isPlaceholderName, PLACEHOLDER_MESSAGE } from "@/lib/museumName";
import { NUDGE_COOKIE, nudgeSchema, readDismissed } from "@/lib/nudges";
import { screenUpload } from "@/lib/uploadSafety";
import { uuidSchema } from "@/lib/validation/onboarding";
import { allEntries } from "@/lib/guestbook";
import { hideEntrySchema } from "@/lib/validation/social";
import {
  artworkAudioSchema,
  artworkLabelSchema,
  artworkUpdateSchema,
  avatarSchema,
  idsSchema,
  layoutSchema,
  museumSettingsSchema,
  museumSwitchSchema,
  newRoomSchema,
  profileSchema,
  roomDatesSchema,
  roomOrderSchema,
  roomUpdateSchema,
} from "@/lib/validation/studio";
import {
  ROOM_COLUMNS,
  STUDIO_ARTWORK_COLUMNS,
  type StudioArtwork,
  type StudioEntry,
  type StudioMuseum,
  type StudioPlacement,
  type StudioRoom,
} from "./types";

type FieldFailure = Failure & { fields?: Record<string, string> };

const MUSEUM_COLUMNS = "id, name, slug, room_style, is_published, is_hidden, currency, units, is_listed, guest_signatures";

/** Studio pages read fresh data after any change (the sidebar counts included). */
const refreshStudio = () => revalidatePath("/studio", "layout");

/** Storage path of a file in the member's folder, from its public URL. */
function ownPath(url: string | null | undefined, userId: string) {
  const marker = "/storage/v1/object/public/artworks/";
  const at = url?.indexOf(marker) ?? -1;
  if (!url || at < 0) return null;
  const path = decodeURIComponent(url.slice(at + marker.length));
  return path.startsWith(`${userId}/`) ? path : null;
}

// ———————————————————————————— artworks ————————————————————————————

export async function updateArtwork(input: unknown): Promise<Result<{ artwork: StudioArtwork }> | FieldFailure> {
  const parsed = artworkUpdateSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, sold, ...fields } = parsed.data;
  // the day it sold stays as it was first noted
  const { data: before } = sold
    ? await ctx.supabase.from("artworks").select("sold_at").eq("id", id).maybeSingle()
    : { data: null };
  const { data, error } = await ctx.supabase
    .from("artworks")
    .update({ ...fields, sold_at: sold ? (before?.sold_at ?? new Date().toISOString()) : null })
    .eq("id", id)
    .select(STUDIO_ARTWORK_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[studio] update artwork", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That piece is no longer in your museum." };
  refreshStudio();
  return { ok: true, artwork: data };
}

/** The label step: title, year, medium, size and tags; the rest of the piece stays as it is. */
export async function labelArtwork(input: unknown): Promise<Result<{ artwork: StudioArtwork }> | FieldFailure> {
  const parsed = artworkLabelSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, ...fields } = parsed.data;
  const { data, error } = await ctx.supabase
    .from("artworks")
    .update(fields)
    .eq("id", id)
    .select(STUDIO_ARTWORK_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[studio] label artwork", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That piece is no longer in your museum." };
  refreshStudio();
  return { ok: true, artwork: data };
}

/** Deletes pieces (and their files). They come off every wall they hung on. */
export async function deleteArtworks(input: unknown): Promise<Result<{ ids: string[] }>> {
  const parsed = idsSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("artworks")
    .delete()
    .in("id", parsed.data)
    .select("id, image_path, thumb_path, audio_path");
  if (error) {
    console.error("[studio] delete artworks", error);
    return UNEXPECTED;
  }
  const paths = data.flatMap((a) => [a.image_path, a.thumb_path]).filter((p): p is string => Boolean(p));
  if (paths.length) {
    const { error: storageError } = await ctx.supabase.storage.from("artworks").remove(paths);
    // the rows are gone either way; a stray file only costs storage
    if (storageError) console.error("[studio] remove files", storageError);
  }
  const recordings = data.flatMap((a) => a.audio_path ?? []);
  if (recordings.length) {
    const { error: storageError } = await ctx.supabase.storage.from("audio").remove(recordings);
    if (storageError) console.error("[studio] remove recordings", storageError);
  }
  refreshStudio();
  return { ok: true, ids: data.map((a) => a.id) };
}

/** Hangs a newly uploaded recording beside a piece, and deletes the one it replaces. */
export async function setArtworkAudio(input: unknown): Promise<Result<{ artwork: StudioArtwork }>> {
  const parsed = artworkAudioSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, file, ext, seconds } = parsed.data;
  // rebuilt here from the id, never taken from the browser
  const path = `${ctx.userId}/${file}.${ext}`;
  const bucket = ctx.supabase.storage.from("audio");
  const { data: there } = await bucket.exists(path);
  if (!there) return { ok: false, error: "The recording didn't arrive. Try again." };
  const screening = await screenUpload({ bucket: "audio", paths: [path], kind: "audio", userId: ctx.userId });
  if (!screening.ok) {
    await bucket.remove([path]);
    return { ok: false, error: screening.error };
  }
  const { data: before } = await ctx.supabase.from("artworks").select("audio_path").eq("id", id).maybeSingle();
  const { data, error } = await ctx.supabase
    .from("artworks")
    .update({ audio_path: path, audio_url: bucket.getPublicUrl(path).data.publicUrl, audio_seconds: seconds })
    .eq("id", id)
    .select(STUDIO_ARTWORK_COLUMNS)
    .maybeSingle();
  if (error || !data) {
    await bucket.remove([path]);
    if (!error) return { ok: false, code: "not_found", error: "That piece is no longer in your museum." };
    console.error("[studio] set audio", error);
    return UNEXPECTED;
  }
  if (before?.audio_path && before.audio_path !== path) await bucket.remove([before.audio_path]);
  refreshStudio();
  return { ok: true, artwork: data };
}

/** Takes a piece's recording down. Its transcript stays with the piece, unseen, for the next one. */
export async function removeArtworkAudio(raw: unknown): Promise<Result<{ artwork: StudioArtwork }>> {
  const parsed = z.uuid().safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data: before } = await ctx.supabase.from("artworks").select("audio_path").eq("id", parsed.data).maybeSingle();
  const { data, error } = await ctx.supabase
    .from("artworks")
    .update({ audio_path: null, audio_url: null, audio_seconds: null })
    .eq("id", parsed.data)
    .select(STUDIO_ARTWORK_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[studio] remove audio", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That piece is no longer in your museum." };
  if (before?.audio_path) await ctx.supabase.storage.from("audio").remove([before.audio_path]);
  refreshStudio();
  return { ok: true, artwork: data };
}

// ———————————————————————————— rooms ————————————————————————————

async function ownMuseumId(ctx: NonNullable<Awaited<ReturnType<typeof member>>>) {
  const { data } = await ctx.supabase.from("museums").select("id").eq("owner_id", ctx.userId).maybeSingle();
  return data?.id ?? null;
}

export async function createRoom(input: unknown): Promise<Result<{ room: StudioRoom }>> {
  const parsed = newRoomSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const museumId = await ownMuseumId(ctx);
  if (!museumId) return UNEXPECTED;

  // new rooms go after the last one
  const { data: last, error: unread } = await ctx.supabase
    .from("rooms")
    .select("order_index")
    .eq("museum_id", museumId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (unread) return UNEXPECTED;

  const { data, error } = await ctx.supabase
    .from("rooms")
    .insert({
      museum_id: museumId,
      name: parsed.data.name,
      order_index: (last?.order_index ?? -1) + 1,
      size: parsed.data.size ?? "gallery",
    })
    .select(ROOM_COLUMNS)
    .single();
  if (error) {
    if (error.message === "plan_limit:rooms") {
      return { ok: false, code: "plan_limit", error: "Your plan has one room. Curators open as many as they like." };
    }
    console.error("[studio] create room", error);
    return UNEXPECTED;
  }
  refreshStudio();
  return { ok: true, room: data };
}

export async function updateRoom(input: unknown): Promise<Result<{ room: StudioRoom }>> {
  const parsed = roomUpdateSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, ...fields } = parsed.data;
  if (Object.values(fields).every((v) => v === undefined)) return { ok: false, error: "Nothing to save." };
  const { data, error } = await ctx.supabase.from("rooms").update(fields).eq("id", id).select(ROOM_COLUMNS).maybeSingle();
  if (error) {
    console.error("[studio] update room", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That room is no longer in your museum." };
  refreshStudio();
  return { ok: true, room: data };
}

/** When a room opens and closes. Followers hear about it on the day it opens. */
export async function setRoomDates(input: unknown): Promise<Result<{ room: StudioRoom }> | FieldFailure> {
  const parsed = roomDatesSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, ...dates } = parsed.data;
  const { data, error } = await ctx.supabase.from("rooms").update(dates).eq("id", id).select(ROOM_COLUMNS).maybeSingle();
  if (error) {
    console.error("[studio] room dates", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That room is no longer in your museum." };
  refreshStudio();
  return { ok: true, room: data };
}

/** Takes a room down (its pieces stay in the collection). The last room stays. */
export async function deleteRoom(raw: unknown): Promise<Result> {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const museumId = await ownMuseumId(ctx);
  if (!museumId) return UNEXPECTED;

  const { count } = await ctx.supabase.from("rooms").select("id", { count: "exact", head: true }).eq("museum_id", museumId);
  if (count === null) return UNEXPECTED;
  if (count <= 1) return { ok: false, error: "A museum keeps at least one room." };

  const { data, error } = await ctx.supabase.from("rooms").delete().eq("id", parsed.data).select("id");
  if (error) {
    console.error("[studio] delete room", error);
    return UNEXPECTED;
  }
  if (!data.length) return { ok: false, code: "not_found", error: "That room is no longer in your museum." };
  refreshStudio();
  return { ok: true };
}

export async function reorderRooms(input: unknown): Promise<Result> {
  const parsed = roomOrderSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { error } = await ctx.supabase.rpc("reorder_rooms", { p_rooms: parsed.data });
  if (error) {
    if (error.code === "P0002") return { ok: false, code: "not_found", error: "Those rooms aren't all yours." };
    console.error("[studio] reorder rooms", error);
    return UNEXPECTED;
  }
  refreshStudio();
  return { ok: true };
}

/** Saves a room's walls (and its size, when that changes with them) in one go, so swaps and moves never half-apply. */
export async function saveLayout(input: unknown): Promise<Result<{ placements: StudioPlacement[] }>> {
  const parsed = layoutSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { roomId, slots, size } = parsed.data;
  const { data, error } = await ctx.supabase.rpc("save_room_layout", { p_room: roomId, p_layout: slots, p_size: size });
  if (error) {
    if (error.code === "P0002") return { ok: false, code: "not_found", error: "That room is no longer in your museum." };
    if (error.message === "room_full") {
      return { ok: false, code: "conflict", error: "This room changed size somewhere else. Reload to see it as it is." };
    }
    if (error.code === "42501") return { ok: false, error: "One of those pieces isn't in your collection." };
    if (error.code === "23503") return { ok: false, error: "One of those pieces was just deleted." };
    console.error("[studio] save layout", error);
    return UNEXPECTED;
  }
  refreshStudio();
  return {
    ok: true,
    placements: data.map(({ id, room_id, artwork_id, wall_slot, note }) => ({ id, room_id, artwork_id, wall_slot, note })),
  };
}

// ———————————————————————————— profile ————————————————————————————

export async function updateProfile(
  input: unknown,
): Promise<
  | Result<{
      profile: { display_name: string | null; bio: string | null; contact_email: string | null; website: string | null };
    }>
  | FieldFailure
> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", ctx.userId)
    .select("display_name, bio, contact_email, website")
    .single();
  if (error) {
    console.error("[studio] update profile", error);
    return UNEXPECTED;
  }
  refreshStudio();
  return { ok: true, profile: data };
}

/** Points the profile at a newly uploaded avatar and deletes the previous one. */
export async function setAvatar(input: unknown): Promise<Result<{ avatarUrl: string }>> {
  const parsed = avatarSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const path = `${ctx.userId}/avatar-${parsed.data.id}.${parsed.data.ext}`;
  const bucket = ctx.supabase.storage.from("artworks");
  const screening = await screenUpload({ bucket: "artworks", paths: [path], kind: "avatar", userId: ctx.userId });
  if (!screening.ok) {
    await bucket.remove([path]);
    return { ok: false, error: screening.error };
  }
  const avatarUrl = bucket.getPublicUrl(path).data.publicUrl;
  const { data: before } = await ctx.supabase.from("profiles").select("avatar_url").eq("id", ctx.userId).single();

  const { error } = await ctx.supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", ctx.userId);
  if (error) {
    await bucket.remove([path]);
    console.error("[studio] set avatar", error);
    return UNEXPECTED;
  }
  const old = ownPath(before?.avatar_url, ctx.userId);
  if (old && old !== path) await bucket.remove([old]);
  refreshStudio();
  return { ok: true, avatarUrl };
}

export async function removeAvatar(): Promise<Result> {
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data: before } = await ctx.supabase.from("profiles").select("avatar_url").eq("id", ctx.userId).single();
  const { error } = await ctx.supabase.from("profiles").update({ avatar_url: null }).eq("id", ctx.userId);
  if (error) return UNEXPECTED;
  const old = ownPath(before?.avatar_url, ctx.userId);
  if (old) await ctx.supabase.storage.from("artworks").remove([old]);
  refreshStudio();
  return { ok: true };
}

// ———————————————————————————— museum ————————————————————————————

export async function updateMuseum(input: unknown): Promise<Result<{ museum: StudioMuseum }> | FieldFailure> {
  const parsed = museumSettingsSchema.safeParse(input);
  if (!parsed.success) return fieldIssues(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  if (isPlaceholderName(parsed.data.name)) {
    // an old stand-in can stay while the style changes; a new one can't come in
    const { data: current } = await ctx.supabase.from("museums").select("name").eq("owner_id", ctx.userId).maybeSingle();
    if (current?.name.trim() !== parsed.data.name) {
      return { ok: false, fields: { name: PLACEHOLDER_MESSAGE }, error: PLACEHOLDER_MESSAGE };
    }
  }

  const { data, error } = await ctx.supabase
    .from("museums")
    .update(parsed.data)
    .eq("owner_id", ctx.userId)
    .select(MUSEUM_COLUMNS)
    .maybeSingle();
  if (error) {
    if (error.code === "23505") {
      return { ok: false, code: "conflict", fields: { slug: "Another museum already lives there." }, error: "That address is taken." };
    }
    if (error.code === "23514") return { ok: false, fields: { slug: "That address can't be used." }, error: "That address can't be used." };
    console.error("[studio] update museum", error);
    return UNEXPECTED;
  }
  if (!data) return UNEXPECTED;
  refreshStudio();
  return { ok: true, museum: data };
}

/** One switch in Settings: being listed on Now showing, or guests signing the guestbook. */
export async function setMuseumSwitch(input: unknown): Promise<Result<{ museum: StudioMuseum }>> {
  const parsed = museumSwitchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Choose on or off." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("museums")
    .update(parsed.data)
    .eq("owner_id", ctx.userId)
    .select(MUSEUM_COLUMNS)
    .maybeSingle();
  if (error || !data) {
    console.error("[studio] museum switch", error);
    return UNEXPECTED;
  }
  if ("is_listed" in parsed.data) refreshShowing();
  refreshStudio();
  return { ok: true, museum: data };
}

/** The public list of museums is kept ready-made; this has it made again. */
const refreshShowing = () => revalidatePath("/museums");

/** Opens the museum to visitors, or closes it to a private preview. */
export async function setMuseumOpen(raw: unknown): Promise<Result<{ museum: StudioMuseum }>> {
  const parsed = z.boolean().safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Choose open or closed." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("museums")
    .update({ is_published: parsed.data })
    .eq("owner_id", ctx.userId)
    .select(MUSEUM_COLUMNS)
    .maybeSingle();
  if (error || !data) return UNEXPECTED;
  if (data.is_listed) refreshShowing();
  refreshStudio();
  return { ok: true, museum: data };
}

// ———————————————————————————— studio home ————————————————————————————

/** Hides a Studio home suggestion in this browser for this member. */
export async function dismissNudge(raw: unknown): Promise<Result> {
  const parsed = nudgeSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const store = await cookies();
  const entry = `${parsed.data}:${ctx.userId}`;
  const kept = readDismissed(store.get(NUDGE_COOKIE)?.value).filter((e) => e !== entry);
  store.set(NUDGE_COOKIE, [...kept.slice(-7), entry].join(","), {
    path: "/studio",
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath("/studio");
  return { ok: true };
}

// ———————————————————————————— guestbook ————————————————————————————

/** Hides an entry from the museum, or shows it again. Only the museum's owner can (RLS). */
export async function setEntryHidden(input: unknown): Promise<Result<{ hidden: boolean }>> {
  const parsed = hideEntrySchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase
    .from("guestbook_entries")
    .update({ is_hidden: parsed.data.hidden })
    .eq("id", parsed.data.entryId)
    .select("is_hidden")
    .maybeSingle();
  if (error) {
    console.error("[guestbook hide]", error.code, error.message);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That entry is gone. Reload to see the guestbook as it is." };
  // letting a guest in is one fewer waiting in the sidebar
  refreshStudio();
  return { ok: true, hidden: data.is_hidden };
}

/** Removes a guest's entry for good (members remove their own; a guest can't come back to). */
export async function removeGuestEntry(raw: unknown): Promise<Result> {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase
    .from("guestbook_entries")
    .delete()
    .eq("id", parsed.data)
    .is("user_id", null)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[guestbook remove]", error.code, error.message);
    return UNEXPECTED;
  }
  // already gone is what they wanted
  if (data) refreshStudio();
  return { ok: true };
}

/** Older entries of the member's own guestbook. */
export async function moreStudioEntries(input: unknown): Promise<Result<{ entries: StudioEntry[]; more: boolean }>> {
  const parsed = z.object({ before: z.iso.datetime({ offset: true }) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Couldn't load more entries." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data: museum } = await ctx.supabase.from("museums").select("id").eq("owner_id", ctx.userId).maybeSingle();
  if (!museum) return { ok: false, code: "not_found", error: "Couldn't find your museum." };
  return { ok: true, ...(await allEntries(ctx.supabase, museum.id, parsed.data.before)) };
}

// ———————————————————————————— enquiries ————————————————————————————

const enquiryStatusSchema = z.object({ id: z.uuid(), status: z.enum(["read", "answered", "archived"]) });

/** Files an enquiry: read, answered or put away. */
export async function setEnquiryStatus(input: unknown): Promise<Result> {
  const parsed = enquiryStatusSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { data, error } = await ctx.supabase
    .from("enquiries")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[enquiries] file", error);
    return UNEXPECTED;
  }
  if (!data) return { ok: false, code: "not_found", error: "That enquiry is gone." };
  refreshStudio();
  return { ok: true };
}

/** Deletes an enquiry for good. */
export async function deleteEnquiry(raw: unknown): Promise<Result> {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { error } = await ctx.supabase.from("enquiries").delete().eq("id", parsed.data);
  if (error) {
    console.error("[enquiries] delete", error);
    return UNEXPECTED;
  }
  refreshStudio();
  return { ok: true };
}
