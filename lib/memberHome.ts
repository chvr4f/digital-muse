import "server-only";
import { ONBOARDING_DONE, getCurrentUser, getMuseum } from "@/lib/dal";

/** The way back to a member's own pages, worded for where they are. */
export type MemberHome = { href: string; label: string };

/** Where the signed-in member's own pages are; null when signed out. */
export async function memberHome(): Promise<MemberHome | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const museum = await getMuseum(user.id);
  if (museum && museum.onboarding_step >= ONBOARDING_DONE) return { href: "/studio", label: "Open your Studio" };
  if (museum || user.wantsMuseum) return { href: "/onboarding", label: "Finish your museum" };
  return { href: "/me", label: "Your account" };
}
