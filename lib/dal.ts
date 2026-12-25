import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { read } from "@/lib/supabase/read";

/** The signed-in member's id and email, verified against the session's signature. Null when signed out. */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const providers = (claims.app_metadata as { providers?: unknown } | undefined)?.providers;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    /** Signed up to open a museum (the artist path): without one yet, they belong in onboarding, not /me. */
    wantsMuseum: meta.wants_museum === true,
    /** They sign in with a password (and not only with Google), so changes to the account can ask for it. */
    hasPassword: Array.isArray(providers) && providers.includes("email"),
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
  return read(
    await supabase
      .from("profiles")
      .select("id, display_name, bio, avatar_url, plan, requested_plan, contact_email, website, is_admin")
      .eq("id", userId)
      .maybeSingle(),
    "a profile",
  );
});

export const getMuseum = cache(async (userId: string) => {
  const supabase = await createClient();
  return read(
    await supabase
      .from("museums")
      .select("id, name, slug, room_style, is_published, is_hidden, currency, units, is_listed, guest_signatures, onboarding_step, created_at")
      .eq("owner_id", userId)
      .maybeSingle(),
    "a member's museum",
  );
});

/** Onboarding is finished once a museum reaches this step. */
export const ONBOARDING_DONE = 8;

/** A link from an email signs its reader in for this long's worth of trust. */
const LINK_TRUST_S = 60 * 60;

/**
 * Whether this session began (or was renewed) with a link from an email in the last hour.
 * Only then may a password be set without knowing the old one: a session left open on a
 * shared computer isn't enough.
 */
export async function cameByEmailLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const amr = data?.claims?.amr;
  if (!Array.isArray(amr)) return false;
  const now = Date.now() / 1000;
  return amr.some((entry) => {
    if (typeof entry !== "object" || entry === null) return false;
    const { method, timestamp } = entry as { method?: unknown; timestamp?: unknown };
    return (
      (method === "otp" || method === "recovery" || method === "magiclink") &&
      typeof timestamp === "number" &&
      now - timestamp < LINK_TRUST_S
    );
  });
}
