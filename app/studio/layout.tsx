import type { Metadata } from "next";
import { isPlanSlug } from "@/lib/plans";
import StudioShell from "@/components/studio/StudioShell";
import { countArtworks, countUnreadNotifications, getStudio } from "./data";

export const metadata: Metadata = { title: { default: "Studio", template: "%s · Studio — Muse" }, robots: { index: false } };

/** Signed-in members with a finished museum. Everyone else finishes onboarding first. */
export default async function StudioLayout({ children }: LayoutProps<"/studio">) {
  const { member, profile, museum } = await getStudio();
  const [artworkCount, unread] = await Promise.all([
    countArtworks(member.userId),
    countUnreadNotifications(member.userId),
  ]);

  return (
    <StudioShell
      data={{
        museum,
        plan: member.plan,
        requestedPlan: isPlanSlug(profile?.requested_plan) ? profile.requested_plan : null,
        email: member.email,
        artworkCount,
        artworkLimit: member.artworkLimit,
        unread,
      }}
    >
      {children}
    </StudioShell>
  );
}
