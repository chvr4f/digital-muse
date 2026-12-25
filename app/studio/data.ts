import "server-only";
import { cache } from "react";
import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";
import { allEntries, waitingEntries } from "@/lib/guestbook";
import { countUnread } from "@/lib/notifications";
import { PLAN_LIMITS, isPlanSlug } from "@/lib/plans";
import { readiness } from "@/lib/readiness";
import { SITE_URL } from "@/lib/site";
import { reportSchema, type VisitorReport } from "@/lib/visitorReport";
import {
  ROOM_COLUMNS,
  STUDIO_ARTWORK_COLUMNS,
  ENQUIRY_COLUMNS,
  type StudioArtwork,
  type StudioEnquiry,
  type StudioMember,
  type StudioMuseum,
  type StudioPlacement,
  type StudioRoom,
  type WeekStats,
} from "./types";

/**
 * The member, their profile and museum, for every studio page. Members who
 * haven't finished onboarding are sent back to it. Cached per request, so the
 * layout and the page share one lookup.
 */
export const getStudio = cache(async (path = "/studio") => {
  const user = await requireUser(path);
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  // visitors' accounts (collectors) have no studio; artists finish their museum first
  if (!museum) redirect(user.wantsMuseum ? "/onboarding" : "/me");
  if (museum.onboarding_step < ONBOARDING_DONE) redirect("/onboarding");

  const plan = isPlanSlug(profile?.plan) ? profile.plan : "resident";
  const member: StudioMember = {
    userId: user.id,
    email: user.email,
    hasPassword: user.hasPassword,
    displayName: profile?.display_name ?? null,
    plan,
    artworkLimit: PLAN_LIMITS[plan].artworks,
    roomLimit: PLAN_LIMITS[plan].rooms,
  };
  const studioMuseum: StudioMuseum = {
    id: museum.id,
    name: museum.name,
    slug: museum.slug,
    room_style: museum.room_style,
    is_published: museum.is_published,
    is_hidden: museum.is_hidden,
    currency: museum.currency,
    units: museum.units,
    is_listed: museum.is_listed,
    guest_signatures: museum.guest_signatures,
  };
  return { member, profile, museum: studioMuseum };
});

export const getArtworks = cache(async (userId: string): Promise<StudioArtwork[]> => {
  const supabase = await createClient();
  return read(
    await supabase
      .from("artworks")
      .select(STUDIO_ARTWORK_COLUMNS)
      .eq("owner_id", userId)
      .order("created_at", { ascending: false }),
    "the library",
  );
});

export const getRooms = cache(async (museumId: string): Promise<StudioRoom[]> => {
  const supabase = await createClient();
  return read(
    await supabase.from("rooms").select(ROOM_COLUMNS).eq("museum_id", museumId).order("order_index").order("created_at"),
    "the rooms",
  );
});

export const getPlacements = cache(async (roomIds: string[]): Promise<StudioPlacement[]> => {
  if (!roomIds.length) return [];
  const supabase = await createClient();
  return read(
    await supabase.from("placements").select("id, room_id, artwork_id, wall_slot, note").in("room_id", roomIds),
    "what hangs in the rooms",
  );
});

/** The "Before the doors open" checklist for the signed-in member's museum. */
export async function getReadiness({ member, profile, museum }: Awaited<ReturnType<typeof getStudio>>) {
  const [artworks, rooms] = await Promise.all([getArtworks(member.userId), getRooms(museum.id)]);
  const placements = await getPlacements(rooms.map((r) => r.id));
  const onWalls = new Set(placements.map((p) => p.artwork_id));
  return readiness({
    museumName: museum.name,
    bio: profile?.bio ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    contactEmail: profile?.contact_email ?? null,
    website: profile?.website ?? null,
    artworkCount: artworks.length,
    // hidden pieces don't hang for visitors
    hung: artworks.filter((a) => onWalls.has(a.id) && !a.is_hidden),
    firstRoomId: rooms[0]?.id ?? null,
  });
}

/** How many pieces the member has, without loading them (the sidebar's counter). */
export const countArtworks = cache(async (userId: string) => {
  const supabase = await createClient();
  const { count } = await supabase.from("artworks").select("id", { count: "exact", head: true }).eq("owner_id", userId);
  return count ?? 0;
});

/** The address this request came in on (for share links), falling back to the configured one. */
export async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "http"}://${host}` : SITE_URL.origin;
}

/** The guestbook for its owner: guests' entries waiting to be let in, then the newest entries (hidden ones too), with how many in all and how many hidden. */
export async function getStudioGuestbook(museumId: string) {
  const supabase = await createClient();
  const count = (hidden?: boolean) => {
    let query = supabase.from("guestbook_entries").select("id", { count: "exact", head: true }).eq("museum_id", museumId).eq("is_pending", false);
    if (hidden !== undefined) query = query.eq("is_hidden", hidden);
    return query.then(({ count }) => count ?? 0);
  };
  const [waiting, page, total, hidden] = await Promise.all([
    waitingEntries(supabase, museumId),
    allEntries(supabase, museumId),
    count(),
    count(true),
  ]);
  return { waiting, ...page, total, hidden };
}

/** How many guests' entries wait for the artist (the sidebar's mark). */
export async function countWaitingEntries(museumId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("guestbook_entries")
    .select("id", { count: "exact", head: true })
    .eq("museum_id", museumId)
    .eq("is_pending", true);
  return count ?? 0;
}

/** Enquiries, newest first: the inbox, or what was put away. */
export async function getEnquiries(museumId: string, archived = false): Promise<StudioEnquiry[]> {
  const supabase = await createClient();
  let query = supabase
    .from("enquiries")
    .select(ENQUIRY_COLUMNS)
    .eq("museum_id", museumId)
    .order("created_at", { ascending: false })
    .limit(200);
  query = archived ? query.eq("status", "archived") : query.neq("status", "archived");
  return read(await query, "the enquiries");
}

/** Whether anyone ever wrote (an inbox emptied into the archive isn't "no enquiries yet"). */
export async function hasEnquiries(museumId: string) {
  const supabase = await createClient();
  const { count } = await supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("museum_id", museumId);
  return Boolean(count);
}

/** How many enquiries haven't been opened yet. */
export async function countNewEnquiries(museumId: string) {
  const supabase = await createClient();
  const { count } = await supabase
    .from("enquiries")
    .select("id", { count: "exact", head: true })
    .eq("museum_id", museumId)
    .eq("status", "new");
  return count ?? 0;
}

/** How many of the member's notifications are unread (the bell's count). */
export async function countUnreadNotifications(userId: string) {
  const supabase = await createClient();
  return countUnread(supabase, userId);
}

const count = z.number().int().nonnegative();
const weekSchema = z.object({
  days: z.array(z.object({ day: z.string(), visitors: count, admires: count, followers: count })).length(7),
  visitors: count,
  admires: count,
  followers: count,
});

/**
 * The Visitors card: unique visitors, admires and new followers over the last
 * seven days, counted by the database for the signed-in artist only. Null when
 * the numbers can't be read (the card says so instead of showing zeros).
 */
export async function getWeekStats(): Promise<WeekStats | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("studio_week_stats");
  if (error) {
    console.error("[studio] week stats", error.message);
    return null;
  }
  const parsed = weekSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** The Visitors page's numbers for the last `days` days; null when they can't be read, or the plan doesn't have them. */
export async function getVisitorReport(days: number): Promise<VisitorReport | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("visitor_report", { p_days: days });
  if (error) {
    console.error("[studio] visitor report", error.message);
    return null;
  }
  const parsed = reportSchema.safeParse(data);
  if (!parsed.success) {
    if (data !== null) console.error("[studio] visitor report shape", parsed.error.message);
    return null;
  }
  return parsed.data;
}
