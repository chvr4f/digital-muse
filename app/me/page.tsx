import type { Metadata } from "next";
import Link from "next/link";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import { museumUrl } from "@/lib/slug";
import { EmptyState, PageHeader, Panel, SectionTitle } from "@/components/studio/ui";

export const metadata: Metadata = { title: "Your account" };

/**
 * A member's own page. Collectors keep what they follow and admire here (Phase 4
 * fills these in); artists find their way back to the Studio.
 */
export default async function MePage() {
  const user = await requireUser("/me");
  const [profile, museum] = await Promise.all([getProfile(user.id), getMuseum(user.id)]);
  const firstName = profile?.display_name?.trim().split(/\s+/)[0];
  const artist = Boolean(museum && museum.onboarding_step >= ONBOARDING_DONE);

  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        label={artist ? "Artist" : "Collector"}
        title={
          firstName ? (
            <>
              Welcome, <span className="italic">{firstName}.</span>
            </>
          ) : (
            "Welcome."
          )
        }
        lede="The museums you follow and the works you admire gather here."
      />

      {artist && museum ? (
        <section
          aria-label="Your museum"
          className="flex flex-col gap-5 rounded-sm border border-gilt/25 bg-[#141210]/70 p-7 backdrop-blur-md md:flex-row md:items-center md:justify-between md:p-9"
        >
          <div className="flex flex-col gap-2">
            <p className="museum-label">Your museum</p>
            <p className="font-display text-3xl font-light text-bone">{museum.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/studio" className="btn-primary btn-compact">
              Open the Studio
            </Link>
            <a href={museumUrl(museum.slug)} className="btn-ghost btn-compact">
              Visit
            </a>
          </div>
        </section>
      ) : (
        <section
          aria-label="Open your own museum"
          className="flex flex-col gap-5 rounded-sm border border-bone/10 bg-[#141210]/60 p-7 backdrop-blur-md md:flex-row md:items-center md:justify-between md:p-9"
        >
          <div className="flex max-w-xl flex-col gap-2">
            <p className="museum-label">Make work of your own?</p>
            <p className="text-sm font-light leading-relaxed text-bone/60">
              Open a museum for it: upload your pieces, hang them in a room and send the link. Your account stays the
              same.
            </p>
          </div>
          <Link href="/onboarding" className="btn-ghost btn-compact shrink-0">
            {museum ? "Finish your museum" : "Open your museum"}
          </Link>
        </section>
      )}

      <Panel>
        <SectionTitle>Following</SectionTitle>
        <EmptyState title="You're not following any museums yet.">
          Follow an artist from their museum&apos;s welcome wall to hear when they open a new room.
        </EmptyState>
      </Panel>

      <Panel>
        <SectionTitle>Admired</SectionTitle>
        <EmptyState title="Nothing admired yet.">The pieces you admire in any museum are kept here.</EmptyState>
      </Panel>

      <Panel>
        <SectionTitle>Account</SectionTitle>
        <div className="flex flex-col gap-1">
          <span className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/45">Signed in as</span>
          <span className="text-sm font-light text-bone/80">{user.email}</span>
        </div>
      </Panel>
    </div>
  );
}
