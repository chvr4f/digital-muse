import { redirect } from "next/navigation";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import { getMuseum, getProfile, requireUser } from "@/lib/dal";
import { findPlan } from "@/lib/plans";

// TODO(phase 3): the studio home (artworks, rooms, settings).
export default async function StudioPage() {
  const user = await requireUser("/studio");
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  if (!museum) redirect("/onboarding");
  const plan = findPlan(profile?.plan);

  return (
    <PlaceholderPage label={`Studio · ${plan?.tier ?? "Resident"}`} title={museum.name}>
      <Lede>
        {museum.is_published ? "Open to visitors" : "A private preview"} at {museum.slug}.muse.app. Your
        artworks, rooms and settings will live here.
      </Lede>
    </PlaceholderPage>
  );
}
