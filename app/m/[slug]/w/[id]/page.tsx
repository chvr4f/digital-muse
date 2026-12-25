import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { z } from "zod";
import { formatPrice } from "@/lib/money";
import { SITE_URL } from "@/lib/site";
import { arSize } from "@/lib/ar";
import { sizeLine } from "@/lib/units";
import SeeOnWall from "@/components/museum/SeeOnWall";
import type { PublicMuseum, PublicPiece, PublicRoom } from "@/components/museum/types";
import { WALL_TONE, WALL_WORDS } from "@/components/room/tones";
import AudioGuide from "@/components/ui/AudioGuide";
import CopyLink from "@/components/ui/CopyLink";
import Icon from "@/components/ui/Icon";
import JsonLd from "@/components/ui/JsonLd";
import { getCurrentAddress, getPublicPiece } from "../../data";

async function find(params: Promise<{ slug: string; id: string }>) {
  const { slug, id } = await params;
  if (!z.uuid().safeParse(id).success) return { slug, id, found: null };
  return { slug, id, found: await getPublicPiece(slug, id) };
}

const titleOf = (piece: PublicPiece) => piece.title || "Untitled";

function describe(piece: PublicPiece, museum: PublicMuseum) {
  const words = (piece.story ?? piece.note)?.replace(/\s+/g, " ");
  if (words) return words.length > 160 ? `${words.slice(0, 157).trimEnd()}…` : words;
  const facts = [piece.medium, piece.year].filter(Boolean).join(", ");
  return `${facts ? `${facts}. ` : ""}By ${museum.artist.name}, on show at ${museum.name}.`;
}

export async function generateMetadata({ params }: PageProps<"/m/[slug]/w/[id]">): Promise<Metadata> {
  const { found } = await find(params);
  if (!found) return { title: "Work not found", robots: { index: false } };
  const { museum, piece } = found;
  const title = `${titleOf(piece)}, by ${museum.artist.name}`;
  const description = describe(piece, museum);
  return {
    title,
    description,
    alternates: { canonical: `/m/${museum.slug}/w/${piece.id}` },
    openGraph: { title, description, url: `/m/${museum.slug}/w/${piece.id}`, type: "article" },
    robots: museum.preview ? { index: false, follow: false } : undefined,
  };
}

/** Into the museum, straight to this work's wall. */
const wallHref = (museum: PublicMuseum, room: PublicRoom, piece: PublicPiece) =>
  `/m/${museum.slug}?${museum.only ? `show=${room.id}&` : ""}intent=${encodeURIComponent(`piece:${piece.id}`)}`;

const neighbour =
  "group flex min-h-14 min-w-0 flex-col justify-center gap-0.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt";

/** One work on a page of its own: what a shared link, a search result or a printed label's code opens. */
export default async function WorkPage({ params }: PageProps<"/m/[slug]/w/[id]">) {
  const { slug, id, found } = await find(params);
  if (!found) {
    const moved = await getCurrentAddress(slug);
    if (moved && moved !== slug) permanentRedirect(`/m/${moved}/w/${id}`);
    notFound();
  }
  const { museum, room, piece } = found;
  const title = titleOf(piece);
  const size = sizeLine(piece.widthCm, piece.heightCm, museum.units);
  // the rest of the room, in the order it hangs: the neighbours on either side, then a look at more
  const hung = [...room.pieces].sort((a, b) => a.slot - b.slot);
  const at = hung.findIndex((p) => p.id === piece.id);
  const previous = at > 0 ? hung[at - 1] : null;
  const next = at >= 0 && at < hung.length - 1 ? hung[at + 1] : null;
  const others = [...hung.slice(at + 1), ...hung.slice(0, Math.max(0, at))].slice(0, 8);
  const href = (p: PublicPiece) => `/m/${museum.slug}/w/${p.id}`;
  const price = piece.forSale && piece.price !== null ? formatPrice(piece.price, museum.currency) : null;
  const wall = wallHref(museum, room, piece);
  // a phone fetches the model by itself, so only what everyone may see
  const hangable = !museum.preview && size !== null && arSize(piece.aspect, piece.widthCm, piece.heightCm) !== null;

  return (
    <div className="flex min-h-dvh flex-col bg-ink text-bone">
      {museum.preview ? null : (
        <JsonLd
          data={{
            "@type": "VisualArtwork",
            name: title,
            url: new URL(`/m/${museum.slug}/w/${piece.id}`, SITE_URL).href,
            image: piece.url,
            description: describe(piece, museum),
            creator: { "@type": "Person", name: museum.artist.name },
            ...(piece.medium ? { artMedium: piece.medium } : {}),
            ...(piece.audio
              ? {
                  audio: {
                    "@type": "AudioObject",
                    contentUrl: piece.audio.url,
                    duration: `PT${piece.audio.seconds}S`,
                    ...(piece.audio.transcript ? { transcript: piece.audio.transcript } : {}),
                  },
                }
              : {}),
            ...(piece.year ? { dateCreated: String(piece.year) } : {}),
            ...(piece.widthCm && piece.heightCm
              ? {
                  width: { "@type": "Distance", name: `${piece.widthCm} cm` },
                  height: { "@type": "Distance", name: `${piece.heightCm} cm` },
                }
              : {}),
            ...(price
              ? { offers: { "@type": "Offer", price: piece.price, priceCurrency: museum.currency, availability: "https://schema.org/InStock" } }
              : {}),
          }}
        />
      )}
      <header className="flex min-h-(--header-h) items-center justify-between gap-6 border-b border-bone/10 px-5 py-2 md:px-10 xl:px-12">
        <Link href={`/m/${museum.slug}`} className="group flex min-h-11 min-w-0 items-center gap-3">
          <Icon name="left" className="h-4 w-4 shrink-0 text-gilt transition-transform group-hover:-translate-x-0.5" />
          <span className="min-w-0">
            <span className="block truncate font-display text-xl leading-tight text-bone">{museum.name}</span>
            {museum.name === museum.artist.name ? null : <span className="block truncate text-note text-ash">{museum.artist.name}</span>}
          </span>
        </Link>
        <Link href="/" className="nav-link shrink-0 font-display text-xl tracking-[0.32em] text-bone/85 hover:text-bone max-sm:hidden">
          MUSE
        </Link>
      </header>

      <main className="grid flex-1 min-[900px]:grid-cols-[minmax(0,1.7fr)_minmax(22rem,1fr)]">
        <div
          data-style={room.style}
          style={WALL_WORDS[room.style]}
          className="wall flex min-h-[46vh] items-center justify-center px-6 py-10 sm:px-12 min-[900px]:sticky min-[900px]:top-0 min-[900px]:h-[calc(100dvh-var(--header-h))] min-[900px]:self-start min-[900px]:p-14"
        >
          <Link href={wall} aria-label={`See “${title}” on the wall`} className="flex min-w-0 max-w-full justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={piece.url}
              alt={title}
              style={{ borderColor: WALL_TONE[room.style].frame }}
              className="block h-auto max-h-[62vh] w-auto max-w-full border-[6px] object-contain shadow-[0_34px_70px_-20px_rgba(0,0,0,0.7)] min-[900px]:max-h-[calc(100dvh-var(--header-h)-8rem)]"
            />
          </Link>
        </div>
        <div className="flex flex-col px-5 py-10 md:px-10 min-[900px]:py-16 xl:px-14">
          <div className="w-full max-w-xl">
            <h1 className="headline break-words text-[2.5rem] text-bone md:text-[3.25rem]">{title}</h1>
            <p className="mt-3 font-display text-xl text-gilt-bright lining-nums">
              {[museum.artist.name, piece.year].filter(Boolean).join(", ")}
            </p>
            {piece.medium || size ? (
              <p className="mt-2 text-copy text-ash">{[piece.medium, size].filter(Boolean).join(" · ")}</p>
            ) : null}
            {piece.sold ? (
              <p className="mt-5 flex items-center gap-2.5 text-copy text-ash">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#c4382e]" />
                Sold
              </p>
            ) : price ? (
              <p className="mt-5 font-display text-[1.75rem] text-bone lining-nums">{price}</p>
            ) : null}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={wall} className="btn-primary">
                {price ? "Enquire in the museum" : "See it on the wall"}
              </Link>
              {hangable ? <SeeOnWall path={href(piece)} title={title} size={size} scannable className="btn-ghost" /> : null}
              <CopyLink className="btn-ghost" />
            </div>
            {piece.audio || piece.note || piece.story ? (
              <div className="mt-9 flex flex-col gap-6 border-t border-bone/12 pt-8">
                {piece.audio ? <AudioGuide recording={piece.audio} title={title} /> : null}
                {piece.note ? <p className="font-display text-xl leading-relaxed text-bone">{piece.note}</p> : null}
                {piece.story ? <p className="whitespace-pre-line break-words text-base leading-[1.75] text-ash">{piece.story}</p> : null}
              </div>
            ) : null}
          </div>
          {previous || next ? (
            <nav aria-label={`${room.name}, work by work`} className="mt-12 grid max-w-xl grid-cols-2 gap-3 border-t border-bone/12 pt-5 min-[900px]:mt-auto">
              {previous ? (
                <Link href={href(previous)} className={neighbour}>
                  <span className="flex items-center gap-1.5 text-note text-stone">
                    <Icon name="left" className="h-3.5 w-3.5" />
                    Previous
                  </span>
                  <span className="truncate text-ui font-medium text-bone group-hover:text-gilt-bright">{titleOf(previous)}</span>
                </Link>
              ) : null}
              {next ? (
                <Link href={href(next)} className={`${neighbour} col-start-2 items-end text-right`}>
                  <span className="flex items-center gap-1.5 text-note text-stone">
                    Next
                    <Icon name="right" className="h-3.5 w-3.5" />
                  </span>
                  <span className="max-w-full truncate text-ui font-medium text-bone group-hover:text-gilt-bright">{titleOf(next)}</span>
                </Link>
              ) : null}
            </nav>
          ) : null}
        </div>
      </main>

      {others.length ? (
        <section aria-labelledby="same-room" className="border-t border-bone/10 px-5 py-12 md:px-10 md:py-16 xl:px-12">
          <h2 id="same-room" className="font-display text-[1.75rem] leading-tight text-bone">
            Also in {room.name}
          </h2>
          <ul className="-mx-5 mt-7 flex items-start gap-5 overflow-x-auto px-5 pb-3 [--row:9rem] [scrollbar-width:thin] md:-mx-10 md:gap-7 md:px-10 md:[--row:12rem] xl:-mx-12 xl:px-12">
            {others.map((p) => (
              <li key={p.id} className="shrink-0" style={{ width: `calc(var(--row) * ${p.aspect})` }}>
                <Link href={href(p)} className="group block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.thumbUrl ?? p.url}
                    alt=""
                    loading="lazy"
                    width={Math.round(p.aspect * 1000)}
                    height={1000}
                    className="block h-(--row) w-full object-cover transition-opacity group-hover:opacity-80"
                  />
                  <span className="mt-3 block truncate text-ui text-ash group-hover:text-bone">{titleOf(p)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
