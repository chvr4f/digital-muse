import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import { getProfile, requireUser } from "@/lib/dal";

// TODO(phase 2): the seven-step setup (name, upload, details, room style, hang, walk through, publish).
export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const profile = await getProfile(user.id);
  const firstName = profile?.display_name?.split(/\s+/)[0];

  return (
    <PlaceholderPage
      label="Your museum"
      title={
        <>
          Let&apos;s build your museum{firstName ? "," : "."}
          {firstName ? (
            <>
              <br />
              <span className="italic">{firstName}.</span>
            </>
          ) : null}
        </>
      }
    >
      <Lede>
        Name it, bring in your work, choose a room and hang the show. The guided setup opens here next.
      </Lede>
    </PlaceholderPage>
  );
}
