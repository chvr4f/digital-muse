import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";
import { PLAN_LIMITS, isPlanSlug } from "@/lib/plans";
import { SITE_URL } from "@/lib/site";
import { aiEnabled } from "@/lib/ai";
import Wizard from "@/components/onboarding/Wizard";
import { ARTWORK_COLUMNS, type OnboardingData } from "./types";

/** The address this request came in on (for the share link), falling back to the configured one. */
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "http"}://${host}` : SITE_URL.origin;
}

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  if (museum && museum.onboarding_step >= ONBOARDING_DONE) redirect("/studio");

  const supabase = await createClient();
  const [artworksAnswer, roomsAnswer] = await Promise.all([
    supabase.from("artworks").select(ARTWORK_COLUMNS).eq("owner_id", user.id).order("created_at"),
    museum ? supabase.from("rooms").select("id, name, order_index, size").eq("museum_id", museum.id).order("order_index") : null,
  ]);
  const artworks = read(artworksAnswer, "a new museum's pieces");
  const rooms = roomsAnswer ? read(roomsAnswer, "a new museum's rooms") : [];
  const roomIds = rooms.map((r) => r.id);
  const placements = roomIds.length
    ? read(
        await supabase.from("placements").select("id, room_id, artwork_id, wall_slot").in("room_id", roomIds),
        "what hangs in a new museum",
      )
    : [];

  const plan = isPlanSlug(profile?.plan) ? profile.plan : "resident";
  const data: OnboardingData = {
    userId: user.id,
    firstName: profile?.display_name?.trim().split(/\s+/)[0] ?? null,
    plan,
    artworkLimit: PLAN_LIMITS[plan].artworks,
    museum: museum
      ? {
          id: museum.id,
          name: museum.name,
          slug: museum.slug,
          room_style: museum.room_style,
          is_published: museum.is_published,
          onboarding_step: museum.onboarding_step,
        }
      : null,
    artworks,
    rooms,
    placements,
    origin: await origin(),
    ai: aiEnabled(),
    profile: {
      bio: profile?.bio ?? null,
      avatarUrl: profile?.avatar_url ?? null,
      contactEmail: profile?.contact_email ?? null,
      website: profile?.website ?? null,
    },
  };

  return <Wizard data={data} />;
}
