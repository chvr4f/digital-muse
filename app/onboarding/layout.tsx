import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import MemberShell from "@/components/member/MemberShell";

export const metadata: Metadata = { title: "Set up your museum", robots: { index: false } };

/** Signed-in members without a finished museum. Anyone who has finished goes on to the studio. */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/onboarding");
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  if (museum && museum.onboarding_step >= ONBOARDING_DONE) redirect("/studio");

  return <MemberShell who={profile?.display_name ?? user.email}>{children}</MemberShell>;
}
