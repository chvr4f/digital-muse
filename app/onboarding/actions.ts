"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { firstIssue, member, SIGNED_OUT, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { ONBOARDING_DONE } from "@/lib/dal";
import { pickSlots, refit, roomShape, sizeFor } from "@/lib/room";
import { screenUpload } from "@/lib/uploadSafety";
import {
  artworkDetailsSchema,
  museumNameSchema,
  newArtworkSchema,
  roomStyleSchema,
  slugSchema,
  stepSchema,
  uuidSchema,
} from "@/lib/validation/onboarding";
import { ARTWORK_COLUMNS, type ArtworkItem, type MuseumItem, type PlacementItem, type RoomItem } from "./types";

const MUSEUM_COLUMNS = "id, name, slug, room_style, is_published, onboarding_step";

// ———————————————————————————— step 1: name ————————————————————————————

export type SlugCheck = { status: "available" | "taken" | "invalid" | "error"; message?: string };

/** Is this address free? (Drafts are invisible to others, so the database answers.) */
export async function checkSlug(raw: unknown): Promise<SlugCheck> {
  const parsed = slugSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid", message: parsed.error.issues[0]?.message };
  const ctx = await member();
  if (!ctx) return { status: "error", message: SIGNED_OUT.error };

  const { data, error } = await ctx.supabase.rpc("slug_available", { candidate: parsed.data });
  if (error) return { status: "error", message: "Couldn't check that address just now." };
  return data ? { status: "available" } : { status: "taken", message: "Another museum already lives there." };
}

/** Creates the museum on the first visit, renames it afterwards. */
export async function saveMuseumName(input: unknown): Promise<Result<{ museum: MuseumItem }>> {
  const parsed = museumNameSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { name, slug } = parsed.data;
  const { data: existing } = await ctx.supabase.from("museums").select("id").eq("owner_id", ctx.userId).maybeSingle();
  const query = existing
    ? ctx.supabase.from("museums").update({ name, slug, onboarding_step: 2 }).eq("id", existing.id)
    : ctx.supabase.from("museums").insert({ name, slug, onboarding_step: 2 });
  const { data, error } = await query.select(MUSEUM_COLUMNS).single();

  if (error) {
    if (error.code === "23505" && error.message.includes("slug")) {
      return { ok: false, field: "slug", code: "conflict", error: "Someone just took that address. Try another." };
    }
    if (error.code === "23514") return { ok: false, field: "slug", error: "That address can't be used." };
    console.error("[onboarding] save museum", error);
    return UNEXPECTED;
  }
  return { ok: true, museum: data };
}

// ———————————————————————————— moving between steps ————————————————————————————

/** Remembers where the member is, so leaving and coming back resumes there. */
export async function goToStep(raw: unknown): Promise<Result<{ step: number }>> {
  const parsed = stepSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const step = parsed.data;

  if (step >= 3) {
    const { count } = await ctx.supabase
      .from("artworks")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", ctx.userId);
    if (!count) return { ok: false, error: "Upload at least one piece first." };
  }

  const { data, error } = await ctx.supabase
    .from("museums")
    .update({ onboarding_step: step })
    .eq("owner_id", ctx.userId)
    .select("id");
  if (error) return UNEXPECTED;
  if (!data.length) return { ok: false, error: "Name your museum first." };
  return { ok: true, step };
}

// ———————————————————————————— step 2: upload ————————————————————————————

/** Records an artwork whose image and thumbnail the browser has just uploaded into the member's folder. */
export async function addArtwork(input: unknown): Promise<Result<{ artwork: ArtworkItem }>> {
  const parsed = newArtworkSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { id, ext, thumbExt, width, height, title, palette } = parsed.data;
  // paths are rebuilt here from the id, never taken from the browser
  const imagePath = `${ctx.userId}/${id}.${ext}`;
  const thumbPath = `${ctx.userId}/${id}-thumb.${thumbExt}`;
  const bucket = ctx.supabase.storage.from("artworks");

  // the safety check (a pass-through for now: see lib/uploadSafety.ts)
  const screening = await screenUpload({
    bucket: "artworks",
    paths: [imagePath, thumbPath],
    kind: "artwork",
    userId: ctx.userId,
  });
  if (!screening.ok) {
    await bucket.remove([imagePath, thumbPath]);
    return { ok: false, error: screening.error };
  }

  const { data, error } = await ctx.supabase
    .from("artworks")
    .insert({
      id,
      image_path: imagePath,
      image_url: bucket.getPublicUrl(imagePath).data.publicUrl,
      thumb_path: thumbPath,
      thumb_url: bucket.getPublicUrl(thumbPath).data.publicUrl,
      image_width: width,
      image_height: height,
      title: title || null,
      palette,
    })
    .select(ARTWORK_COLUMNS)
    .single();

  if (error) {
    await bucket.remove([imagePath, thumbPath]);
    if (error.message === "plan_limit:artworks") {
      return { ok: false, code: "plan_limit", error: "Your museum is full on this plan." };
    }
    console.error("[onboarding] add artwork", error);
    return UNEXPECTED;
  }
  return { ok: true, artwork: data };
}

export async function removeArtwork(raw: unknown): Promise<Result<{ id: string }>> {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("artworks")
    .delete()
    .eq("id", parsed.data)
    .select("image_path, thumb_path, audio_path")
    .maybeSingle();
  if (error) return UNEXPECTED;
  if (data) {
    const paths = [data.image_path, data.thumb_path].filter((p): p is string => Boolean(p));
    await ctx.supabase.storage.from("artworks").remove(paths);
    if (data.audio_path) await ctx.supabase.storage.from("audio").remove([data.audio_path]);
  }
  return { ok: true, id: parsed.data };
}

// ———————————————————————————— step 3: details ————————————————————————————

export async function updateArtworkDetails(input: unknown): Promise<Result<{ artwork: ArtworkItem }>> {
  const parsed = artworkDetailsSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  // fields left out stay undefined, and undefined isn't sent: only what was edited changes
  const { id, ...fields } = parsed.data;
  if (Object.values(fields).every((v) => v === undefined)) return { ok: false, error: "Nothing to save." };

  const { data, error } = await ctx.supabase
    .from("artworks")
    .update(fields)
    .eq("id", id)
    .select(ARTWORK_COLUMNS)
    .maybeSingle();
  if (error) return UNEXPECTED;
  if (!data) return { ok: false, error: "That piece is no longer in your museum." };
  return { ok: true, artwork: data };
}

// ———————————————————————————— step 4: room style ————————————————————————————

export async function saveRoomStyle(raw: unknown): Promise<Result<{ museum: MuseumItem }>> {
  const parsed = roomStyleSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Choose one of the four rooms." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("museums")
    .update({ room_style: parsed.data, onboarding_step: 5 })
    .eq("owner_id", ctx.userId)
    .select(MUSEUM_COLUMNS)
    .maybeSingle();
  if (error) return UNEXPECTED;
  if (!data) return { ok: false, error: "Name your museum first." };
  return { ok: true, museum: data };
}

// ———————————————————————————— step 5: hang the show ————————————————————————————

/**
 * Hangs every piece that isn't on a wall yet: creates the first room if there
 * is none, spreads the new pieces evenly over its free slots, and opens more
 * rooms when a room is full and the plan allows it. Safe to call again.
 */
export async function hangShow(): Promise<
  Result<{ rooms: RoomItem[]; placements: PlacementItem[]; unhung: number }>
> {
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { supabase, userId } = ctx;

  const { data: museum } = await supabase.from("museums").select("id").eq("owner_id", userId).maybeSingle();
  if (!museum) return { ok: false, error: "Name your museum first." };

  // two quick calls can race for the same slots; the second simply tries again
  for (let attempt = 0; attempt < 3; attempt++) {
    const [{ data: rooms }, { data: artworks }] = await Promise.all([
      supabase.from("rooms").select("id, name, order_index, size").eq("museum_id", museum.id).order("order_index"),
      supabase.from("artworks").select("id").eq("owner_id", userId).order("created_at"),
    ]);
    if (!rooms || !artworks) return UNEXPECTED;

    let roomList: RoomItem[] = rooms;
    const { data: existing } = roomList.length
      ? await supabase
          .from("placements")
          .select("id, room_id, artwork_id, wall_slot")
          .in(
            "room_id",
            roomList.map((r) => r.id),
          )
      : { data: [] as PlacementItem[] };
    // not knowing what hangs already, a second hang would double it
    if (!existing) return UNEXPECTED;
    let placements: PlacementItem[] = existing;

    const hung = new Set(placements.map((p) => p.artwork_id));
    let waiting = artworks.filter((a) => !hung.has(a.id)).map((a) => a.id);
    const rows: { room_id: string; artwork_id: string; wall_slot: number; order_index: number }[] = [];
    let roomLimit = false;

    for (let r = 0; waiting.length > 0; r++) {
      if (r === roomList.length) {
        const { data: room, error } = await supabase
          .from("rooms")
          // the smallest room the pieces fill: four works in a hall for twenty-three look lost
          .insert({
            museum_id: museum.id,
            name: r === 0 ? "The First Room" : `Room ${r + 1}`,
            order_index: r,
            size: sizeFor(waiting.length),
          })
          .select("id, name, order_index, size")
          .single();
        if (error) {
          if (error.message === "plan_limit:rooms") roomLimit = true;
          else console.error("[onboarding] create room", error);
          break;
        }
        roomList = [...roomList, room];
      }
      let room = roomList[r];
      const here = placements.filter((p) => p.room_id === room.id);
      // more pieces since the first hang than a small room takes: a larger one, everything keeping its turn
      const needed = roomShape(sizeFor(here.length + waiting.length));
      if (needed.slots.length > roomShape(room.size).slots.length) {
        const moved = refit(here.map((p) => ({ artwork_id: p.artwork_id, slot: p.wall_slot })), needed) ?? [];
        const { data: larger, error } = await supabase.rpc("save_room_layout", {
          p_room: room.id,
          p_layout: moved.map((m) => ({ artwork_id: m.artwork_id, wall_slot: m.slot })),
          p_size: needed.id,
        });
        if (error) {
          console.error("[onboarding] larger room", error);
          return UNEXPECTED;
        }
        room = { ...room, size: needed.id };
        roomList = roomList.map((known) => (known.id === room.id ? room : known));
        placements = [
          ...placements.filter((p) => p.room_id !== room.id),
          ...larger.map(({ id, room_id, artwork_id, wall_slot }) => ({ id, room_id, artwork_id, wall_slot })),
        ];
      }
      const taken = placements.filter((p) => p.room_id === room.id).map((p) => p.wall_slot);
      const shape = roomShape(room.size);
      if (taken.length >= shape.slots.length) continue;
      const slots = pickSlots(waiting.length, taken, shape);
      slots.forEach((slot, i) => rows.push({ room_id: room.id, artwork_id: waiting[i], wall_slot: slot, order_index: slot }));
      waiting = waiting.slice(slots.length);
    }

    if (rows.length) {
      const { data: inserted, error } = await supabase
        .from("placements")
        .insert(rows)
        .select("id, room_id, artwork_id, wall_slot");
      if (error) {
        if (error.code === "23505") continue; // someone else hung first: look again
        console.error("[onboarding] hang", error);
        return UNEXPECTED;
      }
      placements.push(...inserted);
    }
    return { ok: true, rooms: roomList, placements, unhung: roomLimit ? waiting.length : 0 };
  }
  return UNEXPECTED;
}

// ———————————————————————————— step 7: open the doors ————————————————————————————

export async function setPublished(raw: unknown): Promise<Result<{ museum: MuseumItem }>> {
  const parsed = z.boolean().safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Choose open or closed." };
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;

  const { data, error } = await ctx.supabase
    .from("museums")
    .update({ is_published: parsed.data, onboarding_step: 7 })
    .eq("owner_id", ctx.userId)
    .select(MUSEUM_COLUMNS)
    .maybeSingle();
  if (error || !data) return UNEXPECTED;
  return { ok: true, museum: data };
}

/** Marks onboarding done and opens the studio. */
export async function finishOnboarding(): Promise<Failure> {
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { error } = await ctx.supabase
    .from("museums")
    .update({ onboarding_step: ONBOARDING_DONE })
    .eq("owner_id", ctx.userId);
  if (error) return UNEXPECTED;
  redirect("/studio");
}
