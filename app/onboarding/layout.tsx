import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMuseum, ONBOARDING_DONE, requireUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Set up your museum", robots: { index: false } };

/** Signed-in members without a finished museum. Anyone who has finished goes on to the studio. */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/onboarding");
  const museum = await getMuseum(user.id);
  if (museum && museum.onboarding_step >= ONBOARDING_DONE) redirect("/studio");
  return children;
}
