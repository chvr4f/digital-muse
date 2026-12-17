import type { Metadata } from "next";
import Link from "next/link";
import { countOpenReports } from "@/app/admin/data";
import { getMuseum, getProfile, ONBOARDING_DONE, requireUser } from "@/lib/dal";
import { intentParam } from "@/lib/intent";
import { museumUrl } from "@/lib/slug";
import FollowingList from "@/components/member/FollowingList";
import MarkRead from "@/components/member/MarkRead";
import NoticeList from "@/components/member/NoticeList";
import { EmptyState, PageHeader, Panel, SectionTitle, Thumb } from "@/components/studio/ui";
import { ADMIRED_SHOWN, getMyActivity } from "./data";

export const metadata: Metadata = { title: "Your account" };

const aside = "text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 lining-nums";

/**
 * A member's own page: their notifications, the museums they follow and the
 * works they admire; artists find their way back to the Studio.
 */
export default async function MePage() {
  const user = await requireUser("/me");
  const [profile, museum, { notices, following, admired }] = await Promise.all([
    getProfile(user.id),
    getMuseum(user.id),
    getMyActivity(user.id),
  ]);
  const firstName = profile?.display_name?.trim().split(/\s+/)[0];
  const artist = Boolean(museum && museum.onboarding_step >= ONBOARDING_DONE);
  const unread = notices.filter((n) => n.unread).length;
  const openReports = profile?.is_admin ? await countOpenReports() : 0;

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
        <SectionTitle aside={unread ? <span className={`${aside} text-gilt`}>{unread} new</span> : null}>
          Notifications
        </SectionTitle>
        {notices.length ? (
          <>
            <NoticeList notices={notices} />
            {unread ? <MarkRead upTo={notices[0].at} /> : null}
          </>
        ) : (
          <EmptyState title="Nothing new yet.">
            {artist
              ? "New followers, guestbook signatures and admires of your work arrive here, and new rooms in the museums you follow."
              : "Follow a museum and you'll hear here when its artist opens a new room."}
          </EmptyState>
        )}
      </Panel>

      <Panel>
        <SectionTitle aside={following.length ? <span className={aside}>{following.length}</span> : null}>
          Following
        </SectionTitle>
        {following.length ? (
          <FollowingList initial={following} />
        ) : (
          <EmptyState title="You're not following any museums yet.">
            Follow an artist from their museum&apos;s welcome wall or its last wall to hear when a new room opens.
          </EmptyState>
        )}
      </Panel>

      <Panel>
        <SectionTitle
          aside={
            admired.total ? (
              <span className={aside}>
                {admired.total > ADMIRED_SHOWN ? `Your ${ADMIRED_SHOWN} latest of ${admired.total}` : admired.total}
              </span>
            ) : null
          }
        >
          Admired
        </SectionTitle>
        {admired.pieces.length ? (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {admired.pieces.map((piece) => (
              <li key={piece.id}>
                <Link
                  href={`/m/${piece.museum.slug}?intent=${intentParam({ kind: "piece", artworkId: piece.id })}`}
                  className="group flex flex-col gap-3"
                >
                  <span className="block aspect-square overflow-hidden rounded-sm border border-bone/10 bg-charcoal transition-colors group-hover:border-gilt/40">
                    <Thumb
                      src={piece.thumbUrl}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-lg font-light text-bone">{piece.title}</span>
                    <span className="block truncate text-xs font-light text-bone/45">{piece.museum.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing admired yet.">
            {admired.total
              ? "The pieces you admired aren't on show right now. They come back here when their museums open again."
              : "The pieces you admire in any museum are kept here."}
          </EmptyState>
        )}
      </Panel>

      <Panel>
        <SectionTitle>Account</SectionTitle>
        <div className="flex flex-col gap-1">
          <span className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/45">Signed in as</span>
          <span className="text-sm font-light text-bone/80">{user.email}</span>
        </div>
        {profile?.is_admin ? (
          <div className="mt-6 flex flex-col gap-3 border-t border-bone/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-light text-bone/70">
              <span className="text-[0.625rem] uppercase tracking-[0.35em] text-gilt">Moderation</span>
              <span className="mt-1 block lining-nums">
                {openReports
                  ? `${openReports} open ${openReports === 1 ? "report" : "reports"} waiting.`
                  : "No open reports."}
              </span>
            </p>
            <Link href="/admin/reports" className="btn-ghost btn-compact shrink-0">
              Open the reports
            </Link>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
