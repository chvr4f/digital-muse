import type { Metadata } from "next";
import Link from "next/link";
import FeatureButton from "@/components/studio/FeatureButton";
import Stat from "@/components/studio/Stat";
import VisitorsChart from "@/components/studio/VisitorsChart";
import { EmptyState, PageHeader, Panel, SectionTitle, Thumb } from "@/components/studio/ui";
import { roomMoment } from "@/lib/exhibition";
import { planIncludes } from "@/lib/plans";
import { changeLine, columns, duration, inWords, parseSpan, share, SPANS, type VisitorReport } from "@/lib/visitorReport";
import { getArtworks, getPlacements, getRooms, getStudio, getVisitorReport } from "../data";
import type { StudioArtwork, StudioPlacement, StudioRoom } from "../types";

export const metadata: Metadata = { title: "Visitors" };

/** The pieces listed; the rest are in the library with their admires. */
const TOP_PIECES = 10;
/** Pieces nobody stopped at are worth naming once this many visits had the chance. */
const ENOUGH_TO_MISS = 10;

/** A thin gilt bar for a share of the whole; the number beside it says it too. */
function Bar({ percent }: { percent: number }) {
  return (
    <span aria-hidden className="block h-1.5 w-full rounded-full bg-gilt/12">
      <span className="block h-full rounded-full bg-gilt" style={{ width: `${percent}%` }} />
    </span>
  );
}

function Spans({ current }: { current: number }) {
  return (
    <nav aria-label="Period" className="flex flex-wrap gap-2">
      {SPANS.map((s) => (
        <Link
          key={s.days}
          href={`/studio/visitors?days=${s.days}`}
          aria-current={s.days === current ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full border px-5 text-[0.75rem] uppercase tracking-[0.25em] transition-colors lining-nums lg:min-h-9 ${
            s.days === current ? "border-gilt text-gilt" : "border-bone/20 text-bone/60 hover:border-bone/45 hover:text-bone"
          }`}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}

/** The walk from the first door to the last wall: how many got to each place, how long they stayed, and who left from there. */
function TheWalk({ report, rooms }: { report: VisitorReport; rooms: StudioRoom[] }) {
  const byId = new Map(report.rooms.map((r) => [r.id, r]));
  const walked = rooms.filter((r) => byId.has(r.id) || roomMoment({ opensOn: r.opens_on, closesOn: r.closes_on }) === "now");
  const rows = [
    { key: "door", name: "The first door", visits: report.timed, seconds: null, left: report.atTheDoor },
    ...walked.map((r) => {
      const seen = byId.get(r.id);
      return { key: r.id, name: r.name, visits: seen?.visits ?? 0, seconds: seen?.seconds ?? null, left: seen?.left ?? 0 };
    }),
    { key: "end", name: "The last wall", visits: report.reachedEnd, seconds: null, left: null },
  ];
  return (
    <table className="w-full text-left text-sm font-light lining-nums">
      <caption className="sr-only">How far visits went, from the first door to the last wall</caption>
      <thead>
        <tr className="text-[0.75rem] uppercase tracking-[0.2em] text-bone/40">
          <th scope="col" className="pb-3 font-normal">
            Place
          </th>
          <th scope="col" className="w-[34%] pb-3 font-normal">
            Visits
          </th>
          <th scope="col" className="hidden w-24 pb-3 text-right font-normal sm:table-cell">
            Stay
          </th>
          <th scope="col" className="w-16 pb-3 text-right font-normal">
            Left
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className="border-t border-bone/8 align-middle">
            <th scope="row" className="py-3.5 pr-4 font-light text-bone/85">
              {row.name}
              {row.seconds ? <span className="mt-0.5 block text-xs text-bone/45 sm:hidden">{duration(row.seconds)}</span> : null}
            </th>
            <td className="py-3.5 pr-2">
              <span className="flex items-center gap-3">
                <Bar percent={share(row.visits, report.timed)} />
                <span className="w-8 shrink-0 text-right tabular-nums text-bone/85">{row.visits}</span>
              </span>
            </td>
            <td className="hidden py-3.5 text-right tabular-nums text-bone/60 sm:table-cell">{row.seconds ? duration(row.seconds) : "—"}</td>
            <td className="py-3.5 text-right tabular-nums text-bone/60">{row.left ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StoppedAt({ report, artworks }: { report: VisitorReport; artworks: Map<string, StudioArtwork> }) {
  const pieces = report.pieces.flatMap((p) => {
    const art = artworks.get(p.id);
    return art ? [{ ...p, art }] : [];
  });
  if (!pieces.length) {
    return (
      <p className="text-sm font-light leading-relaxed text-bone/55">
        Nobody has stood in front of a piece for more than a moment yet.
      </p>
    );
  }
  return (
    <ol className="flex flex-col">
      {pieces.slice(0, TOP_PIECES).map(({ art, visits, seconds }) => (
        <li key={art.id} className="border-t border-bone/8 first:border-t-0">
          <Link href={`/studio/artworks?edit=${art.id}`} className="group flex items-center gap-4 py-3">
            <Thumb src={art.thumb_url ?? art.image_url} alt="" className="h-12 w-12 shrink-0 rounded-sm object-cover" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="flex items-baseline justify-between gap-4">
                <span className="truncate text-sm font-light text-bone/85 transition-colors group-hover:text-gilt">{art.title || "Untitled"}</span>
                <span className="shrink-0 text-sm font-light tabular-nums text-bone/85 lining-nums">
                  {visits}
                  <span className="sr-only"> {visits === 1 ? "visit" : "visits"}, typically for </span>
                  <span className="ml-3 inline-block min-w-[4.5rem] text-right text-bone/50">{duration(seconds)}</span>
                </span>
              </span>
              <Bar percent={share(visits, report.timed)} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Pieces on open walls that nobody stopped at: often a matter of where they hang. */
function passedBy(report: VisitorReport, rooms: StudioRoom[], placements: StudioPlacement[], artworks: Map<string, StudioArtwork>) {
  if (report.timed < ENOUGH_TO_MISS) return [];
  const seen = new Set(report.pieces.map((p) => p.id));
  const open = new Set(rooms.filter((r) => roomMoment({ opensOn: r.opens_on, closesOn: r.closes_on }) === "now").map((r) => r.id));
  return placements.flatMap((p) => {
    const art = artworks.get(p.artwork_id);
    return art && !art.is_hidden && open.has(p.room_id) && !seen.has(art.id) ? [{ id: art.id, title: art.title || "Untitled", room: p.room_id }] : [];
  });
}

/** Who walks through: how many, how far, how long, and what they stop at. A Curator feature. */
export default async function VisitorsPage({ searchParams }: PageProps<"/studio/visitors">) {
  const { member, museum } = await getStudio("/studio/visitors");
  const days = parseSpan((await searchParams).days);
  const included = planIncludes(member.plan, "curator");
  const [report, rooms, library] = included
    ? await Promise.all([getVisitorReport(days), getRooms(museum.id), getArtworks(member.userId)])
    : [null, [], []];

  const header = (
    <PageHeader
      label="Studio · Visitors"
      title={
        <>
          Who <span className="italic">walked through.</span>
        </>
      }
      lede="How many came, how far they went, and what they stopped at."
    />
  );

  if (!included) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <EmptyState
          title="See what people stop at."
          action={
            <FeatureButton feature="analytics" plan={member.plan} className="btn-primary">
              See what Curator adds
            </FeatureButton>
          }
        >
          On Curator you see how long visits last, how far through the rooms people get, and which pieces hold them. Your Studio
          home keeps counting visitors each week on every plan.
        </EmptyState>
      </div>
    );
  }

  const placements = await getPlacements(rooms.map((r) => r.id));
  const artworks = new Map(library.map((a) => [a.id, a]));
  const names = {
    rooms: new Map(rooms.map((r) => [r.id, r.name])),
    pieces: new Map(library.map((a) => [a.id, a.title || "Untitled"])),
  };

  if (!report || !report.visitors) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <Spans current={days} />
        {!report ? (
          <EmptyState title="Couldn’t count just now.">Your numbers are safe. Reload the page in a moment.</EmptyState>
        ) : museum.is_published ? (
          <EmptyState
            title={`Nobody in the last ${days} days.`}
            action={
              <Link href="/studio/share" className="btn-primary">
                Share your museum
              </Link>
            }
          >
            Send the link to three people who&apos;d like your work. Whoever walks in is counted here.
          </EmptyState>
        ) : (
          <EmptyState
            title="Counting starts when your museum opens."
            action={
              <Link href="/studio/settings" className="btn-ghost btn-compact">
                Open your museum
              </Link>
            }
          >
            Your own walks don&apos;t count.
          </EmptyState>
        )}
      </div>
    );
  }

  const cols = columns(report.days);
  const weekly = cols.length < report.days.length;
  const change = changeLine(report.visitors, report.before, days);
  const missed = passedBy(report, rooms, placements, artworks);
  const missedRoom = missed[0]?.room;

  return (
    <div className="flex flex-col gap-10">
      {header}
      <div className="flex flex-col gap-6">
        <Spans current={days} />
        <p className="max-w-3xl font-display text-2xl font-light leading-snug text-bone/90 lining-nums md:text-[1.75rem]">
          {inWords(report, days, names).join(" ")}
        </p>
      </div>

      <section aria-label="In numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Visitors" value={report.visitors.toLocaleString("en-GB")} note={change ?? "Each counted once"} />
        <Stat
          label="Typical visit"
          value={report.seconds === null ? "—" : duration(report.seconds)}
          note={report.timed ? "Half stay longer, half shorter" : "Times start with the next visit"}
        />
        <Stat
          label="Came back"
          value={String(report.returning)}
          note={report.returning ? `${share(report.returning, report.visitors)}% came on more than one day` : "Nobody twice yet"}
        />
        <Stat
          label="Saw it all"
          value={report.timed ? `${share(report.reachedEnd, report.timed)}%` : "—"}
          note={report.timed ? `${report.reachedEnd} of ${report.timed} reached the last wall` : "Counted from the next visit"}
        />
      </section>

      <Panel>
        <SectionTitle aside={weekly ? <span className="text-xs font-light text-bone/45">Each visitor counts once a day</span> : null}>
          {weekly ? "Week by week" : "Day by day"}
        </SectionTitle>
        <VisitorsChart
          columns={cols}
          what={weekly ? `Visits each week, last ${days} days` : `Visitors each day, last ${days} days`}
          unit={weekly ? "week" : "day"}
        />
      </Panel>

      {report.timed ? (
        <div className="grid gap-10 xl:grid-cols-2 xl:gap-6">
          <Panel>
            <SectionTitle>How far they went</SectionTitle>
            <TheWalk report={report} rooms={rooms} />
          </Panel>
          <Panel>
            <SectionTitle aside={<span className="text-xs font-light text-bone/45">Visits · typical look</span>}>What they stopped at</SectionTitle>
            <StoppedAt report={report} artworks={artworks} />
            {missed.length ? (
              <p className="mt-6 border-t border-bone/10 pt-5 text-sm font-light leading-relaxed text-bone/55">
                Nobody stopped at {missed.slice(0, 2).map((m) => `“${m.title}”`).join(missed.length === 2 ? " or " : ", ")}
                {missed.length > 2 ? ` and ${missed.length - 2} more` : ""}. Try one of them nearer the door.{" "}
                <Link
                  href={`/studio/rooms/${missedRoom}`}
                  className="text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone"
                >
                  Rearrange {names.rooms.get(missedRoom!)}
                </Link>
              </p>
            ) : null}
          </Panel>
        </div>
      ) : null}

      <p className="text-xs font-light leading-relaxed text-bone/40">
        Counted without names: Muse can tell that someone came back, never who they are. Your own walks don&apos;t count. Days are
        counted in UTC.
      </p>
    </div>
  );
}
