import type { Metadata } from "next";
import Link from "next/link";
import { countNewLetters, countOpenReports } from "@/app/admin/data";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import { museumUrl } from "@/lib/slug";
import AccountPanel from "@/components/account/AccountPanel";
import FocusFromHash from "@/components/studio/FocusFromHash";
import Kept from "@/components/member/Kept";
import MarkRead from "@/components/member/MarkRead";
import NoticeList from "@/components/member/NoticeList";
import { EmptyState, PageHeader, Panel, SectionTitle } from "@/components/studio/ui";
import { getMyActivity } from "./data";

export const metadata: Metadata = { title: "Your account" };

const aside = "text-ui text-stone lining-nums";

/**
 * A member's own page: their notifications, the museums they follow and the
 * works they admire; artists find their way back to the Studio.
 */
export default async function MePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { email: moved } = await searchParams;
  const user = await requireUser("/me");
  const [profile, museum, { notices, following, admired }] = await Promise.all([
    getProfile(user.id),
    getMuseum(user.id),
    getMyActivity(user.id),
  ]);
  const firstName = profile?.display_name?.trim().split(/\s+/)[0];
  const artist = Boolean(museum && museum.onboarding_step >= ONBOARDING_DONE);
  const unread = notices.filter((n) => n.unread).length;
  const [openReports, newLetters] = profile?.is_admin ? await Promise.all([countOpenReports(), countNewLetters()]) : [0, 0];

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <PageHeader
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
          className="flex flex-col gap-5 rounded-md border border-gilt/30 bg-plaque p-5 sm:p-7 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex flex-col gap-0.5">
            <p className="text-ui text-ash">Your museum</p>
            <h2 className="font-display text-3xl leading-tight text-bone">{museum.name}</h2>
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
          className="flex flex-col gap-5 rounded-md border border-bone/12 bg-plaque p-5 sm:p-7 md:flex-row md:items-center md:justify-between"
        >
          <div className="flex max-w-xl flex-col gap-1.5">
            <h2 className="font-display text-2xl text-bone">Do you make work of your own?</h2>
            <p className="text-copy leading-relaxed text-ash">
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
        <SectionTitle aside={unread ? <span className={`${aside} text-gilt`}>{unread} new</span> : null}>
          Notifications
        </SectionTitle>
        {notices.length ? (
          <>
            <NoticeList notices={notices} />
            {unread ? <MarkRead upTo={notices[0].at} /> : null}
          </>
        ) : (
          <EmptyState plain title="Nothing new yet.">
            {artist
              ? "New followers, guestbook signatures and admires of your work arrive here, and new rooms in the museums you follow."
              : "Follow a museum and you'll hear here when its artist opens a new room."}
          </EmptyState>
        )}
      </Panel>

      <Kept following={following} admired={admired} />

      <FocusFromHash />
      <AccountPanel
        email={user.email ?? ""}
        hasPassword={user.hasPassword}
        name={profile?.display_name ?? null}
        artist={artist}
        move={moved === "half" || moved === "done" ? moved : undefined}
      />

      {profile?.is_admin ? (
        <Panel>
          <SectionTitle>Back room</SectionTitle>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-ui lining-nums text-ash">
              {openReports
                ? `${openReports} open ${openReports === 1 ? "report" : "reports"} waiting.`
                : "No open reports."}{" "}
              {newLetters ? `${newLetters} new ${newLetters === 1 ? "letter" : "letters"}.` : "No new letters."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/admin/reports" className="btn-ghost btn-compact shrink-0">
                Reports
              </Link>
              <Link href="/admin/letters" className="btn-ghost btn-compact shrink-0">
                Letters
              </Link>
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
