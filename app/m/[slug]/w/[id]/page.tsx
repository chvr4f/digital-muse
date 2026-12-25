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
import AudioGuide from "@/components/ui/AudioGuide";
import CopyLink from "@/components/ui/CopyLink";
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
  const others = room.pieces.filter((p) => p.id !== piece.id).slice(0, 6);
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
      <header className="flex items-center justify-between gap-6 px-6 py-6 md:px-12 md:py-8">
        <Link href={`/m/${museum.slug}`} className="min-w-0">
          <span className="museum-label block truncate">{museum.name}</span>
          {museum.name === museum.artist.name ? null : (
            <span className="mt-1.5 block truncate font-display text-lg font-light text-bone/70">{museum.artist.name}</span>
          )}
        </Link>
        <Link href="/" className="font-display text-xl tracking-[0.32em] text-bone/80 transition-colors hover:text-bone">
          MUSE
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[110rem] flex-1 flex-col items-center justify-center gap-10 px-6 pb-16 pt-4 min-[900px]:flex-row min-[900px]:gap-16 min-[900px]:px-14">
        <Link href={wall} aria-label={`See “${title}” on the wall`} className="flex min-w-0 justify-center min-[900px]:max-w-[58vw]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={piece.url}
            alt={title}
            className="block h-auto max-h-[62vh] w-auto max-w-full border-[6px] border-[#181510] object-contain shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] min-[900px]:max-h-[74vh]"
          />
        </Link>
        <div className="w-full max-w-xl min-[900px]:w-[clamp(320px,30vw,28rem)] min-[900px]:shrink-0">
          <p className="museum-label mb-5">{[museum.artist.name, piece.year].filter(Boolean).join(" — ")}</p>
          <h1 className="headline break-words text-4xl text-bone md:text-5xl">{title}</h1>
          {piece.medium || size ? (
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-bone/70">{[piece.medium, size].filter(Boolean).join(" · ")}</p>
          ) : null}
          <div className="gilt-rule my-7 w-20" />
          {piece.audio ? <AudioGuide recording={piece.audio} title={title} className="mb-7" /> : null}
          {piece.note ? <p className="mb-6 font-display text-lg font-light italic leading-relaxed text-bone/90">{piece.note}</p> : null}
          {piece.story ? <p className="whitespace-pre-line break-words text-[0.9375rem] leading-[1.75] text-bone/85 md:text-base">{piece.story}</p> : null}
          {piece.sold ? (
            <p className="mt-7 flex items-center gap-2.5 text-[0.6875rem] uppercase tracking-[0.3em] text-bone/70">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#b3261e]" />
              Sold
            </p>
          ) : price ? (
            <p className="mt-7 font-display text-2xl font-light text-bone lining-nums">{price}</p>
          ) : null}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href={wall} className="btn-primary">
              {price ? "Enquire in the museum" : "See it on the wall"}
            </Link>
            {hangable ? (
              <SeeOnWall path={`/m/${museum.slug}/w/${piece.id}`} title={title} size={size} scannable className="btn-ghost btn-compact" />
            ) : null}
            <CopyLink />
          </div>
        </div>
      </main>

      {others.length ? (
        <section aria-labelledby="same-room" className="border-t border-bone/10 px-6 py-10 md:px-14">
          <h2 id="same-room" className="museum-label mb-6">
            Also in {room.name}
          </h2>
          <ul className="flex flex-wrap items-end gap-5">
            {others.map((p) => (
              <li key={p.id}>
                <Link href={`/m/${museum.slug}/w/${p.id}`} className="group block w-28 sm:w-36">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.thumbUrl ?? p.url}
                    alt=""
                    loading="lazy"
                    className="block max-h-44 w-full object-contain object-bottom transition-opacity group-hover:opacity-80"
                  />
                  <span className="mt-3 block truncate text-xs font-light text-bone/60 group-hover:text-gilt">{titleOf(p)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
