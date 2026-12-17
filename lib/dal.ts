import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** The signed-in member's id and email, verified against the session's signature. Null when signed out. */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    /** Signed up to open a museum (the artist path): without one yet, they belong in onboarding, not /me. */
    wantsMuseum: meta.wants_museum === true,
  };
});

/** For pages that only members see: sends everyone else to /login, then back here. */
export async function requireUser(next: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export const getProfile = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, bio, avatar_url, plan, requested_plan, contact_email, website, is_admin")
    .eq("id", userId)
    .maybeSingle();
  return data;
});

export const getMuseum = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("museums")
    .select("id, name, slug, room_style, is_published, is_hidden, onboarding_step, created_at")
    .eq("owner_id", userId)
    .maybeSingle();
  return data;
});

/** Onboarding is finished once a museum reaches this step. */
export const ONBOARDING_DONE = 8;
