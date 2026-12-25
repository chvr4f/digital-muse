import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/studio/PrintButton";
import { Thumb } from "@/components/studio/ui";
import { datesLine } from "@/lib/exhibition";
import { formatPrice } from "@/lib/money";
import { paperQr } from "@/lib/qr";
import { needsTitle } from "@/lib/readiness";
import { museumDomain, museumUrl } from "@/lib/slug";
import { isUnits, sizeLine } from "@/lib/units";
import { getArtworks, getPlacements, getRooms, getStudio, requestOrigin } from "../../data";
import type { StudioArtwork } from "../../types";

export const metadata: Metadata = { title: "Print" };

function Code({ url, className }: { url: string; className: string }) {
  return (
    <div
      role="img"
      aria-label={`QR code for ${url}`}
      className={`shrink-0 [&>svg]:h-auto [&>svg]:w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: paperQr(url, 0) }}
    />
  );
}

/** One page to print: `?sheet=poster` or `?sheet=labels`, for one room (`&room=`). White paper on screen too, so it looks as it prints. */
export default async function PrintPage({ searchParams }: PageProps<"/studio/share/print">) {
  const { member, museum } = await getStudio("/studio/share");
  const [params, rooms, artworks, origin] = await Promise.all([
    searchParams,
    getRooms(museum.id),
    getArtworks(member.userId),
    requestOrigin(),
  ]);
  const room = rooms.find((r) => r.id === params.room) ?? rooms[0];
  if (!room) notFound();
  const placements = await getPlacements([room.id]);
  const byId = new Map(artworks.map((a) => [a.id, a]));
  const pieces = placements
    .sort((a, b) => a.wall_slot - b.wall_slot)
    .flatMap((p) => byId.get(p.artwork_id) ?? [])
    .filter((a) => !a.is_hidden);
  const units = isUnits(museum.units) ? museum.units : "cm";
  const url = museumUrl(museum.slug, origin);
  const labels = params.sheet === "labels";
  const artist = member.displayName?.trim() || museum.name;
  const dates = datesLine({ opensOn: room.opens_on, closesOn: room.closes_on });
  const cover = pieces.find((a) => !needsTitle(a.title)) ?? pieces[0];

  const label = (a: StudioArtwork) => {
    const size = sizeLine(a.width_cm, a.height_cm, units);
    return (
      <li key={a.id} className="flex min-h-[52mm] break-inside-avoid items-start justify-between gap-[6mm] border border-black/25 p-[7mm] -mb-px -mr-px">
        <div className="flex min-w-0 flex-col">
          <p className="text-[9pt]">{artist}</p>
          <p className="mt-[1mm] font-display text-[16pt] leading-tight">
            <span className="italic">{a.title?.trim() || "Untitled"}</span>
            {a.year ? <span className="lining-nums">, {a.year}</span> : null}
          </p>
          <p className="mt-[2.5mm] text-[8.5pt] leading-snug text-black/70">
            {[a.medium, size].filter(Boolean).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
          {a.sold_at ? (
            <p className="mt-[2.5mm] text-[8.5pt]">Sold</p>
          ) : a.for_sale && a.price !== null ? (
            <p className="mt-[2.5mm] text-[8.5pt] lining-nums">{formatPrice(a.price, museum.currency)}</p>
          ) : null}
        </div>
        <Code url={`${url}/w/${a.id}`} className="w-[18mm]" />
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <p className="museum-label mb-2">{labels ? "Wall labels" : "Poster"}</p>
          <h1 className="font-display text-3xl font-light text-bone">{room.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/studio/share" className="btn-ghost btn-compact">
            Back
          </Link>
          <PrintButton />
        </div>
      </header>

      {labels ? (
        pieces.length ? (
          <ol className="grid bg-white p-[10mm] text-black sm:grid-cols-2 print:grid-cols-2 print:p-0">{pieces.map(label)}</ol>
        ) : (
          <p className="text-sm font-light text-bone/55 print:hidden">Nothing hangs in {room.name} yet, so there&apos;s nothing to label.</p>
        )
      ) : (
        // 250 mm: one page, on A4 and on the shorter US Letter
        <article className="mx-auto flex aspect-[210/297] w-full max-w-[210mm] flex-col items-center bg-white px-[8%] py-[9%] text-center text-black print:aspect-auto print:h-[250mm] print:max-w-none print:p-0">
          <p className="text-[clamp(0.6rem,1.6vw,10pt)] uppercase tracking-[0.35em]">{museum.name}</p>
          <h2 className="mt-[3%] text-balance font-display text-[clamp(1.8rem,6.5vw,44pt)] font-light leading-[1.05]">{room.name}</h2>
          <p className="mt-[2.5%] text-[clamp(0.75rem,2vw,13pt)] font-light">
            {museum.name === artist ? null : artist}
            {museum.name !== artist && dates ? " · " : null}
            <span className="lining-nums">{dates}</span>
          </p>
          <div className="my-[6%] flex min-h-0 w-full flex-1 items-center justify-center">
            {cover ? <Thumb src={cover.image_url} alt={cover.title ?? "A piece in the exhibition"} className="max-h-full max-w-full object-contain" /> : null}
          </div>
          <div className="flex w-full items-end justify-between gap-6 text-left">
            <div>
              <p className="font-display text-[clamp(1rem,3vw,18pt)] font-light leading-tight">Walk through it in 3D</p>
              <p className="mt-1 text-[clamp(0.65rem,1.7vw,10pt)] font-light text-black/70">
                Scan the code. No app, no ticket.
              </p>
              <p className="mt-3 break-all text-[clamp(0.6rem,1.5vw,9pt)]">{origin.includes("localhost") ? museumDomain(museum.slug) : url.replace(/^https?:\/\//, "")}</p>
            </div>
            <Code url={url} className="w-[20%] min-w-20" />
          </div>
        </article>
      )}
    </div>
  );
}
