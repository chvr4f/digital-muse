import Link from "next/link";
import { cookies } from "next/headers";
import { looksGenerated } from "@/lib/museumName";
import { isDismissed, NUDGE_COOKIE } from "@/lib/nudges";
import { findPlan, planIncludes, type PlanSlug } from "@/lib/plans";
import { CONTACT_EMAIL } from "@/lib/site";
import { isRoomStyle, ROOM_STYLES, SLOTS_PER_ROOM } from "@/lib/room";
import { museumDomain, museumUrl } from "@/lib/slug";
import AdmireMark from "@/components/museum/AdmireMark";
import FeatureButton from "@/components/studio/FeatureButton";
import Nudge from "@/components/studio/Nudge";
import ShareButton from "@/components/studio/ShareButton";
import Sparkline from "@/components/studio/Sparkline";
import { Badge, EmptyState, PageHeader, SectionTitle, Thumb } from "@/components/studio/ui";
import { getArtworks, getPlacements, getRooms, getStudio, getWeekStats, requestOrigin } from "./data";
import type { WeekStats } from "./types";

const tile =
  "group flex h-full flex-col gap-3 rounded-sm border border-bone/10 bg-[#141210]/60 p-6 text-left backdrop-blur-md transition-colors duration-300 hover:border-gilt/40";

/** The card's name is its label and title ("Upload: Add new pieces"); the sentence under it describes it. */
const tileName = (label: string, title: string) => `${label}: ${title}`;

function TileBody({ id, label, title, text }: { id: string; label: string; title: string; text: string }) {
  return (
    <>
      <span className="text-[0.5625rem] uppercase tracking-[0.35em] text-gilt">{label}</span>
      <span className="font-display text-2xl font-light text-bone">{title}</span>
      <span id={id} className="text-xs font-light leading-relaxed text-bone/50">
        {text}
      </span>
      <span aria-hidden className="mt-auto pt-2 text-bone/40 transition-transform duration-300 group-hover:translate-x-1">
        →
      </span>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-sm border border-bone/10 bg-[#141210]/40 p-5">
      <span className="text-[0.5625rem] uppercase tracking-[0.35em] text-bone/45">{label}</span>
      <span className="font-display text-4xl font-light leading-none text-bone lining-nums">{value}</span>
      <span className="text-[0.6875rem] font-light text-bone/45">{note}</span>
    </div>
  );
}

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Unique visitors over the last seven days, with the week drawn as a line, and
 * the admires and new followers that came with them. Every plan sees these;
 * deeper analytics stay a Curator feature.
 */
function VisitorsCard({
  week,
  published,
  plan,
  analytics,
}: {
  week: WeekStats | null;
  published: boolean;
  plan: PlanSlug;
  analytics: boolean;
}) {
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
    <div className="flex flex-col gap-2 rounded-sm border border-bone/10 bg-[#141210]/40 p-5">
      <span className="flex items-baseline justify-between gap-2 text-[0.5625rem] uppercase tracking-[0.35em] text-bone/45">
        Visitors
        <span className="tracking-[0.25em] text-bone/30">7 days</span>
      </span>
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <span className={`font-display text-4xl font-light leading-none lining-nums ${week ? "text-bone" : "text-bone/35"}`}>
          {week ? week.visitors : "—"}
        </span>
        {week ? <Sparkline values={week.days.map((d) => d.visitors)} label={spoken} /> : null}
      </div>
      <span className="text-[0.6875rem] font-light text-bone/45 lining-nums">{note}</span>
      {analytics ? null : (
        <FeatureButton
          feature="analytics"
          plan={plan}
          className="self-start text-left text-[0.625rem] font-light text-bone/40 underline decoration-bone/20 underline-offset-4 hover:text-bone"
        >
          More with Analytics
        </FeatureButton>
      )}
    </div>
  );
}

export default async function StudioHome() {
  const { member, profile, museum } = await getStudio();
  const [artworks, rooms, origin, cookieStore, week] = await Promise.all([
    getArtworks(member.userId),
    getRooms(museum.id),
    requestOrigin(),
    cookies(),
    getWeekStats(),
  ]);
  const placements = await getPlacements(rooms.map((r) => r.id));

  const firstName = member.displayName?.trim().split(/\s+/)[0];
  const style = isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood";
  const styleInfo = ROOM_STYLES.find((s) => s.id === style)!;
  const hung = new Set(placements.map((p) => p.artwork_id)).size;
  const firstRoom = rooms[0];
  const url = museumUrl(museum.slug, origin);
  const tier = findPlan(member.plan)?.tier;
  const analytics = planIncludes(member.plan, "curator");
  const dismissed = cookieStore.get(NUDGE_COOKIE)?.value;
  const renameNudge = looksGenerated(museum.name) && !isDismissed(dismissed, "name", member.userId);
  const bioNudge = !profile?.bio?.trim() && !isDismissed(dismissed, "bio", member.userId);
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
          <p className="text-[0.5625rem] uppercase tracking-[0.35em] text-ember">Hidden after a report</p>
          <p className="text-sm font-light leading-relaxed text-bone/70">
            {museum.is_hidden
              ? "Muse's moderators have hidden your museum after a visitor reported it. Visitors can't open it, and it's left out of follows and announcements."
              : `Muse's moderators have hidden ${hiddenPieces === 1 ? "one of your pieces" : `${hiddenPieces} of your pieces`} after a report. ${
                  hiddenPieces === 1 ? "It stays" : "They stay"
                } in your library but no longer hang${hiddenPieces === 1 ? "s" : ""} for visitors.`}{" "}
            If you think this is a mistake, write to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>
      ) : null}

      {renameNudge || bioNudge ? (
        <div className="-mt-4 flex flex-col gap-3">
          {renameNudge ? (
            <Nudge id="name" label="Name your museum" href="/studio/settings#museum-name" cta="Rename">
              &ldquo;{museum.name}&rdquo; reads like a placeholder. Give it the name you want over the door.
            </Nudge>
          ) : null}
          {bioNudge ? (
            <Nudge id="bio" label="About the artist" href="/studio/settings#profile-bio" cta="Add a bio">
              Add a bio so visitors know who made this.
            </Nudge>
          ) : null}
        </div>
      ) : null}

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
                : "A private preview. Open it from Share when you're ready for visitors."}
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
            <ShareButton slug={museum.slug} published={museum.is_published} origin={origin} className="btn-primary">
              Share
            </ShareButton>
            <a href={url} target="_blank" rel="noreferrer" className="btn-ghost">
              Visit
            </a>
          </div>
        </div>
      </section>

      {/* quick actions */}
      <section aria-label="Quick actions" className="grid gap-4 md:grid-cols-3">
        <Link
          href="/studio/artworks?upload=1"
          aria-label={tileName("Upload", "Add new pieces")}
          aria-describedby="tile-upload"
          className={tile}
        >
          <TileBody id="tile-upload" label="Upload" title="Add new pieces" text="Drop images in; they're resized and saved as they arrive." />
        </Link>
        <Link
          href={firstRoom ? `/studio/rooms/${firstRoom.id}` : "/studio/rooms"}
          aria-label={tileName("Edit room", firstRoom ? firstRoom.name : "Your rooms")}
          aria-describedby="tile-room"
          className={tile}
        >
          <TileBody
            id="tile-room"
            label="Edit room"
            title={firstRoom ? firstRoom.name : "Your rooms"}
            text="Move pieces between the wall slots, then walk through it in 3D."
          />
        </Link>
        <ShareButton
          slug={museum.slug}
          published={museum.is_published}
          origin={origin}
          aria-label={tileName("Share", "Send the link")}
          aria-describedby="tile-share"
          className={tile}
        >
          <TileBody id="tile-share" label="Share" title="Send the link" text="The address, a QR code, and the switch that opens the doors." />
        </ShareButton>
      </section>

      {/* numbers */}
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
        <Stat label="On the walls" value={String(hung)} note={`${rooms.length * SLOTS_PER_ROOM - placements.length} empty slots`} />
        <VisitorsCard week={week} published={museum.is_published} plan={member.plan} analytics={analytics} />
      </section>

      {/* latest work */}
      <section aria-label="Recent pieces">
        <SectionTitle
          aside={
            artworks.length ? (
              <Link href="/studio/artworks" className="nav-link text-[0.625rem] uppercase tracking-[0.3em] text-gilt">
                All artworks
              </Link>
            ) : null
          }
        >
          Recent pieces
        </SectionTitle>
        {artworks.length ? (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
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
                    <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-ink/75 px-2 py-0.5 text-[0.625rem] text-gilt lining-nums backdrop-blur-sm">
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
  );
}
