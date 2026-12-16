import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import MemberShell from "@/components/member/MemberShell";

export const metadata: Metadata = { title: "Studio", robots: { index: false } };

/** Signed-in members with a finished museum. Everyone else finishes onboarding first. */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/studio");
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  if (!museum || museum.onboarding_step < ONBOARDING_DONE) redirect("/onboarding");

  return <MemberShell who={profile?.display_name ?? user.email}>{children}</MemberShell>;
}
