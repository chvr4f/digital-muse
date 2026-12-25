import Link from "next/link";
import { cookies } from "next/headers";
import { isDismissed, NUDGE_COOKIE } from "@/lib/nudges";
import { findPlan } from "@/lib/plans";
import { firstFree, nextStep, type NextStep } from "@/lib/nextStep";
import { listNotifications } from "@/lib/notifications";
import { showLine } from "@/lib/exhibition";
import { hungPieces } from "@/lib/hung";
import { isRoomStyle } from "@/lib/room";
import { museumDomain, museumUrl } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import NoticeList from "@/components/member/NoticeList";
import AdmireMark from "@/components/museum/AdmireMark";
import Checklist from "@/components/studio/Checklist";
import LiveNow from "@/components/studio/LiveNow";
import MuseumStrip from "@/components/studio/MuseumStrip";
import ShareButton from "@/components/studio/ShareButton";
import Sparkline from "@/components/studio/Sparkline";
import Stat from "@/components/studio/Stat";
import Icon from "@/components/ui/Icon";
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

const inlineLink = "text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone";

/**
 * Unique visitors over the last seven days, with the week drawn as a line, and
 * the admires and new followers that came with them. Every plan sees these;
 * the page behind it (how long, how far, what they stopped at) is for Curators.
 */
function VisitorsStat({ week, published }: { week: WeekStats | null; published: boolean }) {
  const quiet = week !== null && week.visitors + week.admires + week.followers === 0;
  const note = !week
    ? "Couldn't count this week just now."
    : !published && quiet
      ? "Counting starts when your museum opens."
      : quiet
        ? "A quiet week so far. Share the link."
        : `${plural(week.admires, "admire", "admires")}, ${plural(week.followers, "new follower", "new followers")}`;
  const spoken = week
    ? `Visitors each day, last 7 days: ${week.days
        .map((d, i) => `${i === week.days.length - 1 ? "today" : WEEKDAY.format(new Date(d.day))} ${d.visitors}`)
        .join(", ")}`
    : "";

  return (
    <Stat
      label={
        <>
          <Link href="/studio/visitors" className={inlineLink}>
            Visitors
          </Link>{" "}
          this week
        </>
      }
      value={week ? String(week.visitors) : "—"}
      note={note}
      aside={week ? <Sparkline values={week.days.map((d) => d.visitors)} label={spoken} className="mb-1" /> : null}
    />
  );
}

/** The one thing worth doing next, with the way to it. */
function NextStepCard({ step }: { step: NextStep }) {
  return (
    <section
      aria-label="Next step"
      className="flex flex-col gap-4 rounded-md border border-gilt/30 bg-gilt/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between md:px-7"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl leading-tight text-bone lining-nums">{step.title}</h2>
        <p className="max-w-xl text-copy text-ash lining-nums">{step.detail}</p>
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

  const byId = new Map(artworks.map((art) => [art.id, art]));
  const strip = rooms.map((room) => {
    const pieces = hungPieces(room, placements, byId);
    const show = showLine({ opensOn: room.opens_on, closesOn: room.closes_on, keepAfter: room.keep_after });
    return {
      id: room.id,
      name: room.name,
      style: isRoomStyle(room.style) ? room.style : style,
      pieces,
      note: [pieces.length ? plural(pieces.length, "piece", "pieces") : "Nothing hung yet", show].filter(Boolean).join(", "),
    };
  });
  const open = museum.is_published && !museum.is_hidden;

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title={
          firstName ? (
            <>
              Good to see you, <span className="italic">{firstName}.</span>
            </>
          ) : (
            "Your studio."
          )
        }
        actions={
          <>
            <a href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-compact">
              Visit
              <Icon name="out" className="h-4 w-4" />
            </a>
            <ShareButton
              slug={museum.slug}
              published={museum.is_published}
              gaps={ready.gaps}
              origin={origin}
              className="btn-primary btn-compact"
            >
              Share
            </ShareButton>
          </>
        }
      />

      {museum.is_hidden || hiddenPieces ? (
        <section aria-label="Hidden by the moderators" className="flex flex-col gap-1.5 rounded-md border border-ember/35 bg-ember/[0.06] p-5 md:px-7">
          <p className="text-copy font-medium text-ember">Hidden after a report</p>
          <p className="max-w-3xl text-copy text-ash">
            {museum.is_hidden
              ? "Muse's moderators have hidden your museum after a visitor reported it. Visitors can't open it, and it's left out of follows and announcements."
              : `Muse's moderators have hidden ${hiddenPieces === 1 ? "one of your pieces" : `${hiddenPieces} of your pieces`} after a report. ${
                  hiddenPieces === 1 ? "It stays" : "They stay"
                } in your library but no longer hang${hiddenPieces === 1 ? "s" : ""} for visitors.`}{" "}
            If you think this is a mistake,{" "}
            <Link href="/contact" className={inlineLink}>
              write to us
            </Link>
            .
          </p>
        </section>
      ) : null}

      {/* before opening day the list comes first; afterwards the museum does */}
      {showChecklist && !museum.is_published ? <Checklist readiness={ready} published={false} /> : null}
      {step ? <NextStepCard step={step} /> : null}

      {/* the museum itself */}
      <section aria-label="Your museum" className="overflow-hidden rounded-md border border-bone/12 bg-plaque">
        {strip.length ? <MuseumStrip rooms={strip} /> : null}
        <div className={`flex flex-col gap-x-8 gap-y-3 px-5 py-4 md:flex-row md:items-center md:justify-between ${strip.length ? "border-t border-bone/10" : ""}`}>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <Badge tone={museum.is_hidden ? "ember" : open ? "open" : "muted"}>
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${museum.is_hidden ? "bg-ember" : museum.is_published ? "bg-gilt" : "bg-stone"}`}
              />
              {museum.is_hidden ? "Hidden" : museum.is_published ? "Published" : "Draft"}
            </Badge>
            <p className="text-ui text-ash">
              {museum.is_hidden
                ? "Hidden by the moderators: only you can walk in."
                : museum.is_published
                  ? "Anyone with the link can walk in."
                  : allReady
                    ? "A private preview, ready to open from Share."
                    : "A private preview: only you can walk in."}
            </p>
            {open ? <LiveNow museumId={museum.id} /> : null}
          </div>
          <p className="min-w-0 truncate text-ui text-stone">{museumDomain(museum.slug)}</p>
        </div>
      </section>

      {/* numbers: one strip; each spans three shared rows (label, number, note), so they line up however the labels wrap */}
      <section
        aria-label="At a glance"
        className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-x-0 lg:[&>*+*]:border-l lg:[&>*+*]:border-bone/12 lg:[&>*+*]:pl-7"
      >
        <VisitorsStat week={week} published={museum.is_published} />
        <Stat
          label="On the walls"
          value={String(hung)}
          note={
            free ? (
              <Link href={`/studio/rooms/${free.room.id}`} className={inlineLink}>
                {plural(free.places, "place", "places")} free in {free.room.name}
              </Link>
            ) : (
              "Every place is taken"
            )
          }
        />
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
      </section>

      {showChecklist && museum.is_published ? <Checklist readiness={ready} published /> : null}

      <div className="grid gap-12 border-t border-bone/10 pt-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
        <section aria-label="Lately">
          <SectionTitle>Lately</SectionTitle>
          {lately.length ? (
            <NoticeList notices={lately} />
          ) : (
            <p className="text-copy text-ash">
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
                  className="group -my-3 inline-block py-3 text-ui font-medium text-gilt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt"
                >
                  <span className="nav-link">All artworks</span>
                </Link>
              ) : null
            }
          >
            Recent pieces
          </SectionTitle>
          {artworks.length ? (
            // rows of one height, each picture in its own proportions
            <ul className="flex flex-wrap gap-2.5 after:grow-[99] after:content-['']">
              {artworks.slice(0, 7).map((art) => {
                const aspect = art.image_width && art.image_height ? art.image_width / art.image_height : 1;
                return (
                  <li key={art.id} style={{ flexGrow: aspect, flexBasis: `${aspect * 7.5}rem` }}>
                    <Link
                      href={`/studio/artworks?edit=${art.id}`}
                      aria-label={`Edit ${art.title || "Untitled"}${
                        art.admire_count ? `, ${art.admire_count} ${art.admire_count === 1 ? "admire" : "admires"}` : ""
                      }`}
                      className="group relative block overflow-hidden rounded-[3px] bg-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt"
                      style={{ aspectRatio: aspect }}
                    >
                      <Thumb
                        src={art.thumb_url ?? art.image_url}
                        alt=""
                        className="h-full w-full object-cover transition-[filter] duration-300 group-hover:brightness-110"
                      />
                      {art.admire_count ? (
                        <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-[0.75rem] font-medium text-gilt-bright lining-nums">
                          <AdmireMark filled className="h-2 w-2" />
                          {art.admire_count}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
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
