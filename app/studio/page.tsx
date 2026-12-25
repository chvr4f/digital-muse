import Link from "next/link";
import { cookies } from "next/headers";
import { isDismissed, NUDGE_COOKIE } from "@/lib/nudges";
import { findPlan } from "@/lib/plans";
import { firstFree, nextStep, type NextStep } from "@/lib/nextStep";
import { listNotifications } from "@/lib/notifications";
import { isRoomStyle, ROOM_STYLES } from "@/lib/room";
import { museumDomain, museumUrl } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import NoticeList from "@/components/member/NoticeList";
import AdmireMark from "@/components/museum/AdmireMark";
import Checklist from "@/components/studio/Checklist";
import LiveNow from "@/components/studio/LiveNow";
import ShareButton from "@/components/studio/ShareButton";
import Sparkline from "@/components/studio/Sparkline";
import Stat from "@/components/studio/Stat";
import { Badge, EmptyState, PageHeader, SectionTitle, Thumb } from "@/components/studio/ui";
import {
  countNewEnquiries,
  countWaitingEntries,
  getArtworks,
  getPlacements,
  getReadiness,
  getRooms,
  getStudio,
  getWeekStats,
  requestOrigin,
} from "./data";
import type { WeekStats } from "./types";

/** How many notices the home page shows; the bell has the rest. */
const LATELY = 5;

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Unique visitors over the last seven days, with the week drawn as a line, and
 * the admires and new followers that came with them. Every plan sees these;
 * the page behind it (how long, how far, what they stopped at) is for Curators.
 */
function VisitorsCard({ week, published }: { week: WeekStats | null; published: boolean }) {
  const quiet = week !== null && week.visitors + week.admires + week.followers === 0;
  const note = !week
    ? "Couldn't count this week just now."
    : !published && quiet
      ? "Counting starts when your museum opens."
      : quiet
        ? "A quiet week so far. Share the link."
        : `${plural(week.admires, "admire", "admires")} · ${plural(week.followers, "new follower", "new followers")}`;
  const spoken = week
    ? `Visitors each day, last 7 days: ${week.days
        .map((d, i) => `${i === week.days.length - 1 ? "today" : WEEKDAY.format(new Date(d.day))} ${d.visitors}`)
        .join(", ")}`
    : "";

  return (
    <div className="row-span-3 grid grid-rows-subgrid gap-2 rounded-sm border border-bone/10 bg-[#141210]/40 p-4 sm:p-5">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-[0.75rem] uppercase tracking-[0.2em] text-bone/45 sm:tracking-[0.3em]">
        <Link href="/studio/visitors" className="text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone">
          Visitors
        </Link>
        <span className="whitespace-nowrap tracking-[0.15em] text-bone/30 sm:tracking-[0.25em]">7 days</span>
      </span>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <span className={`font-display text-4xl font-light leading-none lining-nums ${week ? "text-bone" : "text-bone/35"}`}>
          {week ? week.visitors : "—"}
        </span>
        {week ? <Sparkline values={week.days.map((d) => d.visitors)} label={spoken} /> : null}
      </div>
      <span className="text-[0.75rem] font-light text-bone/45 lining-nums">{note}</span>
    </div>
  );
}

/** The one thing worth doing next, with the way to it. */
function NextStepCard({ step }: { step: NextStep }) {
  return (
    <section
      aria-label="Next step"
      className="flex flex-col gap-5 rounded-sm border border-gilt/30 bg-gilt/[0.05] p-6 sm:flex-row sm:items-center sm:justify-between md:px-8"
    >
      <div className="flex flex-col gap-2">
        <p className="museum-label">Next</p>
        <h2 className="font-display text-2xl font-light text-bone lining-nums md:text-3xl">{step.title}</h2>
        <p className="max-w-xl text-sm font-light leading-relaxed text-bone/60 lining-nums">{step.detail}</p>
      </div>
      <Link href={step.href} className="btn-primary btn-compact shrink-0 self-start sm:self-center">
        {step.cta}
      </Link>
    </section>
  );
}

export default async function StudioHome() {
  const studio = await getStudio();
  const { member, museum } = studio;
  const supabase = await createClient();
  const [artworks, rooms, origin, cookieStore, week, ready, waitingEntries, newEnquiries, lately] = await Promise.all([
    getArtworks(member.userId),
    getRooms(museum.id),
    requestOrigin(),
    cookies(),
    getWeekStats(),
    getReadiness(studio),
    countWaitingEntries(museum.id),
    countNewEnquiries(museum.id),
    listNotifications(supabase, member.userId, LATELY),
  ]);
  const placements = await getPlacements(rooms.map((r) => r.id));

  const firstName = member.displayName?.trim().split(/\s+/)[0];
  const style = isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood";
  const styleInfo = ROOM_STYLES.find((s) => s.id === style)!;
  const hung = new Set(placements.map((p) => p.artwork_id)).size;
  const url = museumUrl(museum.slug, origin);
  const tier = findPlan(member.plan)?.tier;
  const free = firstFree(rooms, placements);
  // until the doors open the checklist stays; once open, until it's done or put away
  const allReady = ready.done === ready.total;
  const showChecklist =
    !museum.is_published || (!allReady && !isDismissed(cookieStore.get(NUDGE_COOKIE)?.value, "checklist", member.userId));
  const step = showChecklist
    ? null
    : nextStep({
        published: museum.is_published,
        listed: museum.is_listed,
        newEnquiries,
        waitingEntries,
        artworks,
        rooms,
        placements,
        visitors: week?.visitors ?? null,
      });
  const hiddenPieces = artworks.filter((a) => a.is_hidden).length;

  return (
    <div className="flex flex-col gap-12">
      <PageHeader
        label="Studio"
        title={
          firstName ? (
            <>
              Good to see you, <span className="italic">{firstName}.</span>
            </>
          ) : (
            "Your studio."
          )
        }
        lede="Hang new work, rearrange the rooms and send the link to the people who should see it."
      />

      {museum.is_hidden || hiddenPieces ? (
        <section
          aria-label="Hidden by the moderators"
          className="-mt-4 flex flex-col gap-1.5 rounded-sm border border-ember/30 bg-[#141210]/60 p-5 backdrop-blur-md md:px-7"
        >
          <p className="text-[0.75rem] uppercase tracking-[0.35em] text-ember">Hidden after a report</p>
          <p className="text-sm font-light leading-relaxed text-bone/70">
            {museum.is_hidden
              ? "Muse's moderators have hidden your museum after a visitor reported it. Visitors can't open it, and it's left out of follows and announcements."
              : `Muse's moderators have hidden ${hiddenPieces === 1 ? "one of your pieces" : `${hiddenPieces} of your pieces`} after a report. ${
                  hiddenPieces === 1 ? "It stays" : "They stay"
                } in your library but no longer hang${hiddenPieces === 1 ? "s" : ""} for visitors.`}{" "}
            If you think this is a mistake,{" "}
            <Link href="/contact" className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
              write to us
            </Link>
            .
          </p>
        </section>
      ) : null}

      {showChecklist ? <Checklist readiness={ready} published={museum.is_published} /> : null}
      {step ? <NextStepCard step={step} /> : null}

      {/* the museum itself */}
      <section
        aria-label="Your museum"
        className="grid overflow-hidden rounded-sm border border-gilt/25 bg-[#141210]/70 backdrop-blur-md md:grid-cols-[1.15fr_1fr]"
      >
        <div className="relative aspect-[16/10] md:aspect-auto md:min-h-72">
          <Thumb src={styleInfo.preview} alt={`${styleInfo.name} room`} className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-ink/70 via-transparent to-transparent md:bg-linear-to-r md:from-transparent md:via-transparent md:to-[#141210]/80" />
          <div className="absolute left-5 top-5">
            <Badge tone={museum.is_published && !museum.is_hidden ? "open" : "muted"} className="bg-ink/60 backdrop-blur-sm">
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${museum.is_hidden ? "bg-ember" : museum.is_published ? "bg-gilt" : "bg-bone/40"}`}
              />
              {museum.is_hidden ? "Hidden" : museum.is_published ? "Published" : "Draft"}
            </Badge>
          </div>
        </div>
        <div className="flex flex-col gap-5 p-7 md:p-9">
          <p className="museum-label">Your museum</p>
          <h2 className="font-display text-4xl font-light leading-tight text-bone">{museum.name}</h2>
          <p className="text-sm font-light text-bone/55">
            {museumDomain(museum.slug)} · {styleInfo.name} · {rooms.length} room{rooms.length === 1 ? "" : "s"}
          </p>
          <p className="text-sm font-light leading-relaxed text-bone/55">
            {museum.is_hidden
              ? "Hidden by the moderators: only you can walk in."
              : museum.is_published
                ? "Open to visitors. Anyone with the link can walk in."
                : allReady
                  ? "A private preview, ready to open. Open it from Share when you're ready for visitors."
                  : "A private preview: only you can walk in. The list above takes you to opening day."}
          </p>
          {museum.is_published && !museum.is_hidden ? <LiveNow museumId={museum.id} /> : null}
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
            <ShareButton slug={museum.slug} published={museum.is_published} gaps={ready.gaps} origin={origin} className="btn-primary">
              Share
            </ShareButton>
            <a href={url} target="_blank" rel="noreferrer" className="btn-ghost">
              Visit
            </a>
          </div>
        </div>
      </section>

      {/* numbers */}
      {/* each card spans three shared rows (label, number, note), so the numbers line up however the labels wrap */}
      <section aria-label="At a glance" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Pieces"
          value={String(artworks.length)}
          note={member.artworkLimit === null ? "No limit" : `of ${member.artworkLimit} on ${tier}`}
        />
        <Stat
          label="Rooms"
          value={String(rooms.length)}
          note={member.roomLimit === null ? "Open as many as you like" : `of ${member.roomLimit} on ${tier}`}
        />
        <Stat
          label="On the walls"
          value={String(hung)}
          note={
            free ? (
              <Link
                href={`/studio/rooms/${free.room.id}`}
                className="text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone"
              >
                {plural(free.places, "place", "places")} free in {free.room.name}
              </Link>
            ) : (
              "Every place is taken"
            )
          }
        />
        <VisitorsCard week={week} published={museum.is_published} />
      </section>

      <div className="grid gap-12 lg:grid-cols-2 lg:gap-10">
        <section aria-label="Lately">
          <SectionTitle>Lately</SectionTitle>
          {lately.length ? (
            <NoticeList notices={lately} />
          ) : (
            <p className="border-t border-bone/10 pt-5 text-sm font-light leading-relaxed text-bone/50">
              {museum.is_published
                ? "Nothing yet. New followers, admired pieces, guestbook entries and enquiries show up here."
                : "Once your museum is open, new followers, admired pieces and guestbook entries show up here."}
            </p>
          )}
        </section>

        {/* latest work */}
        <section aria-label="Recent pieces">
          <SectionTitle
            aside={
              artworks.length ? (
                // the link reaches 44 px tall for a thumb; the underline stays under the words
                <Link
                  href="/studio/artworks"
                  className="group -my-3 inline-block py-3 text-[0.75rem] uppercase tracking-[0.3em] text-gilt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt"
                >
                  <span className="nav-link">All artworks</span>
                </Link>
              ) : null
            }
          >
            Recent pieces
          </SectionTitle>
          {artworks.length ? (
            <ul className="grid grid-cols-3 gap-3">
              {artworks.slice(0, 6).map((art) => (
                <li key={art.id}>
                  <Link
                    href={`/studio/artworks?edit=${art.id}`}
                    aria-label={`Edit ${art.title || "Untitled"}${
                      art.admire_count ? `, ${art.admire_count} ${art.admire_count === 1 ? "admire" : "admires"}` : ""
                    }`}
                    className="group relative block aspect-square overflow-hidden rounded-sm border border-bone/10 bg-charcoal"
                  >
                    <Thumb
                      src={art.thumb_url ?? art.image_url}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    {art.admire_count ? (
                      <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-[0.75rem] text-gilt lining-nums backdrop-blur-sm">
                        <AdmireMark filled className="h-2 w-2" />
                        {art.admire_count}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="Your walls are empty. Upload your first piece."
              action={
                <Link href="/studio/artworks?upload=1" className="btn-primary">
                  Upload
                </Link>
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
