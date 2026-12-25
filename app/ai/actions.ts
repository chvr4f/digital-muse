"use server";

import { AiError, aiMessage, aiStatus } from "@/lib/ai";
import { themeHang, writeIntro, writeNotes, type CuratePiece } from "@/lib/ai/curator";
import { suggestLabel, type LabelSuggestion } from "@/lib/ai/label";
import { firstIssue, member, SIGNED_OUT, UNEXPECTED, type Failure, type Result } from "@/lib/actions";
import { assignSlots, orderByColour, orderByYear, type CurateMode } from "@/lib/curate";
import { planIncludes } from "@/lib/plans";
import { pickSlots, roomShape } from "@/lib/room";
import { createAdminClient } from "@/lib/supabase/admin";
import { curateSchema, introSchema, suggestSchema } from "@/lib/validation/ai";

type Action = "ai_suggest" | "ai_curate";

/** Uses one of today's requests. Returns how many are left, or why not. */
async function take(
  supabase: NonNullable<Awaited<ReturnType<typeof member>>>["supabase"],
  action: Action,
  scope: string,
): Promise<{ left: number } | Failure> {
  const { data, error } = await supabase.rpc("take_ai_allowance", { p_action: action, p_scope: scope });
  if (!error) return { left: data };
  if (error.message.includes("rate_limit:ai_suggest")) {
    return { ok: false, code: "rate_limit", error: "That's today's 20 suggestions. More tomorrow." };
  }
  if (error.message.includes("rate_limit:ai_curate")) {
    return { ok: false, code: "rate_limit", error: "The curator has worked 5 times for you today. More tomorrow." };
  }
  if (error.message.includes("plan_limit:ai_curate")) {
    return { ok: false, code: "plan_limit", error: "Room curating comes with the Curator plan." };
  }
  console.error("[ai] allowance", error);
  return UNEXPECTED;
}

/** The AI service failed, not the member: that request doesn't count. */
async function refund(userId: string, action: Action) {
  const { error } = (await createAdminClient()?.rpc("refund_ai_allowance", { p_user: userId, p_action: action })) ?? {};
  if (error) console.error("[ai] refund", error);
}

function aiFailure(error: unknown): Failure {
  if (error instanceof AiError) {
    return { ok: false, code: error.reason === "resting" ? "rate_limit" : undefined, error: aiMessage(error.reason, error.retryAfterMs) };
  }
  console.error("[ai]", error);
  return UNEXPECTED;
}

const MIME: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

// ———————————————————————————— a piece's label ————————————————————————————

/**
 * A title, medium and tags for one of your pieces, from its thumbnail. Nothing is saved:
 * the member picks what to keep.
 */
export async function suggestArtworkLabel(input: unknown): Promise<Result<{ suggestion: LabelSuggestion; left: number }>> {
  const parsed = suggestSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { supabase, userId } = ctx;

  const status = aiStatus("vision");
  if (!status.ok) return { ok: false, code: status.reason === "resting" ? "rate_limit" : undefined, error: aiMessage(status.reason, status.retryAfterMs) };

  const { data: artwork } = await supabase
    .from("artworks")
    .select("id, thumb_path, tags")
    .eq("id", parsed.data.artworkId)
    .eq("owner_id", userId)
    .maybeSingle();
  if (!artwork) return { ok: false, code: "not_found", error: "That piece is no longer in your collection." };

  // the stored thumbnail, read as the member: never a URL, so nothing outside our storage is fetched
  const path = artwork.thumb_path;
  const mime = MIME[path?.split(".").pop()?.toLowerCase() ?? ""];
  if (!path || !path.startsWith(`${userId}/`) || !mime) {
    return { ok: false, error: "Suggestions work on images uploaded here. Upload this piece again to use them." };
  }
  const { data: blob } = await supabase.storage.from("artworks").download(path);
  if (!blob || blob.size === 0 || blob.size > 3 * 1024 * 1024) {
    return { ok: false, error: "We couldn't read this piece's image. Try again in a moment." };
  }

  const allowance = await take(supabase, "ai_suggest", artwork.id);
  if ("ok" in allowance) return allowance;

  try {
    const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
    const suggestion = await suggestLabel({ mime, base64 }, artwork.tags ?? []);
    return { ok: true, suggestion, left: allowance.left };
  } catch (error) {
    await refund(userId, "ai_suggest");
    return aiFailure(error);
  }
}

/** The member's newest pieces that hang in none of their rooms, at most `limit`. */
async function unhungPieces(
  supabase: NonNullable<Awaited<ReturnType<typeof member>>>["supabase"],
  userId: string,
  museumId: string,
  limit: number,
): Promise<string[]> {
  if (limit <= 0) return [];
  const [{ data: placed }, { data: artworks }] = await Promise.all([
    supabase.from("placements").select("artwork_id, rooms!inner(museum_id)").eq("rooms.museum_id", museumId),
    supabase.from("artworks").select("id").eq("owner_id", userId).eq("is_hidden", false).order("created_at", { ascending: false }),
  ]);
  if (!placed) return [];
  const hung = new Set(placed.map((p) => p.artwork_id));
  return (artworks ?? []).filter((a) => !hung.has(a.id)).slice(0, limit).map((a) => a.id);
}

// ———————————————————————————— a room's introduction ————————————————————————————

/** A draft of a room's introduction, from what hangs in it. Nothing is saved: the artist edits it first. */
export async function draftIntro(input: unknown): Promise<Result<{ intro: string; left: number }>> {
  const parsed = introSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { supabase, userId } = ctx;

  const { data: room } = await supabase
    .from("rooms")
    .select("id, name, museums!inner(owner_id)")
    .eq("id", parsed.data.roomId)
    .eq("museums.owner_id", userId)
    .maybeSingle();
  if (!room) return { ok: false, code: "not_found", error: "That room is no longer in your museum." };
  const { data: placements } = await supabase
    .from("placements")
    .select("wall_slot, artworks!inner(title, year, medium, tags, palette)")
    .eq("room_id", room.id)
    .order("wall_slot");
  if (!placements || placements.length < 2) {
    return { ok: false, error: "Hang at least two pieces in this room, then ask again." };
  }

  const status = aiStatus("text");
  if (!status.ok) {
    return { ok: false, code: status.reason === "resting" ? "rate_limit" : undefined, error: aiMessage(status.reason, status.retryAfterMs) };
  }
  const allowance = await take(supabase, "ai_curate", room.id);
  if ("ok" in allowance) return allowance;
  try {
    const intro = await writeIntro(
      placements.map(({ artworks: a }, i) => ({
        ref: `p${i + 1}`,
        title: a.title,
        year: a.year,
        medium: a.medium,
        tags: a.tags ?? [],
        palette: a.palette ?? [],
      })),
      room.name,
    );
    return { ok: true, intro, left: allowance.left };
  } catch (error) {
    await refund(userId, "ai_curate");
    return aiFailure(error);
  }
}

// ———————————————————————————— a room's hang ————————————————————————————

export type CuratedSlot = {
  artwork_id: string;
  wall_slot: number;
  /** A new curator's note; null leaves the piece's note as it is. */
  note: string | null;
  theme: string | null;
};

export type CurateProposal = {
  mode: CurateMode;
  slots: CuratedSlot[];
  /** Said beside the proposal, e.g. when the order came without notes. */
  notice: string | null;
  /** Curated hangs left today; null when this one didn't use one. */
  left: number | null;
};

/**
 * Proposes an order for the pieces already in a room, on the same slots, with a note for
 * each; with `fill`, pieces from the library that hang nowhere join them until the room is
 * full. Colour and date orders are worked out here; the AI writes the notes, and for a
 * theme hang it also does the grouping. Nothing is saved until the member accepts.
 */
export async function curateRoom(input: unknown): Promise<Result<{ proposal: CurateProposal }>> {
  const parsed = curateSchema.safeParse(input);
  if (!parsed.success) return firstIssue(parsed.error);
  const ctx = await member();
  if (!ctx) return SIGNED_OUT;
  const { supabase, userId } = ctx;
  const { roomId, mode, fill } = parsed.data;

  const [{ data: profile }, { data: museum }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("id", userId).maybeSingle(),
    supabase.from("museums").select("id").eq("owner_id", userId).maybeSingle(),
  ]);
  if (!profile) return SIGNED_OUT;
  if (!planIncludes(profile.plan, "curator")) {
    return { ok: false, code: "plan_limit", error: "Room curating comes with the Curator plan." };
  }

  const { data: room } = museum
    ? await supabase.from("rooms").select("id, size").eq("id", roomId).eq("museum_id", museum.id).maybeSingle()
    : { data: null };
  if (!room || !museum) return { ok: false, code: "not_found", error: "That room is no longer in your museum." };

  const { data: hanging } = await supabase
    .from("placements")
    .select("artwork_id, wall_slot")
    .eq("room_id", room.id)
    .order("wall_slot");
  // a proposal made without knowing what hangs here could take it all down
  if (!hanging) return UNEXPECTED;
  const placements = [...hanging];
  if (fill) {
    const shape = roomShape(room.size);
    const waiting = await unhungPieces(supabase, userId, museum.id, shape.slots.length - placements.length);
    pickSlots(waiting.length, placements.map((p) => p.wall_slot), shape).forEach((wall_slot, i) =>
      placements.push({ artwork_id: waiting[i], wall_slot }),
    );
    placements.sort((a, b) => a.wall_slot - b.wall_slot);
  }
  if (placements.length < 2) {
    return {
      ok: false,
      error: fill
        ? "There aren't enough pieces to hang yet. Upload a few more, then ask again."
        : "Hang at least two pieces in this room, then ask again.",
    };
  }
  const { data: artworks } = await supabase
    .from("artworks")
    .select("id, title, year, medium, tags, palette")
    .in(
      "id",
      placements.map((p) => p.artwork_id),
    );
  const byId = new Map((artworks ?? []).map((a) => [a.id, a]));

  // refs instead of ids: shorter, and nothing of ours leaves for the model
  const pieces = placements.flatMap((p, i): (CuratePiece & { id: string; slot: number })[] => {
    const a = byId.get(p.artwork_id);
    return a
      ? [
          {
            id: a.id,
            slot: p.wall_slot,
            ref: `p${i + 1}`,
            title: a.title,
            year: a.year,
            medium: a.medium,
            tags: a.tags ?? [],
            palette: a.palette ?? [],
          },
        ]
      : [];
  });
  const idOf = new Map(pieces.map((p) => [p.ref, p.id]));
  const slots = pieces.map((p) => p.slot);

  const status = aiStatus("text");
  if (mode === "theme" && !status.ok) {
    return { ok: false, code: status.reason === "resting" ? "rate_limit" : undefined, error: aiMessage(status.reason, status.retryAfterMs) };
  }

  // colour and date orders don't need the AI: without it, they come without notes
  let left: number | null = null;
  let notice: string | null = null;
  if (status.ok) {
    const allowance = await take(supabase, "ai_curate", room.id);
    if ("ok" in allowance) {
      if (mode === "theme" || allowance.code !== "rate_limit") return allowance;
      notice = `${allowance.error} Here's the order, without notes.`;
    } else {
      left = allowance.left;
    }
  } else {
    notice = `${aiMessage(status.reason, status.retryAfterMs)} Here's the order, without notes.`;
  }

  let order: string[];
  let notes = new Map<string, string>();
  let themes = new Map<string, string>();
  try {
    if (mode === "theme") {
      ({ order, notes, themes } = await themeHang(pieces));
    } else {
      const ordered = mode === "color" ? orderByColour(pieces) : orderByYear(pieces);
      order = ordered.map((p) => p.ref);
      if (left !== null) {
        try {
          notes = await writeNotes(ordered, mode);
        } catch (error) {
          await refund(userId, "ai_curate");
          left += 1;
          notice = `${aiFailure(error).error} Here's the order, without notes.`;
        }
      }
    }
  } catch (error) {
    await refund(userId, "ai_curate");
    return aiFailure(error);
  }

  return {
    ok: true,
    proposal: {
      mode,
      slots: assignSlots(
        order.map((ref) => idOf.get(ref)!),
        slots,
      ).map((s, i) => ({ ...s, note: notes.get(order[i]) ?? null, theme: themes.get(order[i]) ?? null })),
      notice,
      left,
    },
  };
}
