import Link from "next/link";
import { dayName } from "@/lib/exhibition";
import type { Showing } from "@/lib/museums";

/** One museum that's open: a piece from its walls, its name, whose it is and what's on. */
export default function MuseumCard({ museum }: { museum: Showing }) {
  const works = `${museum.works} ${museum.works === 1 ? "work" : "works"}`;
  const rooms = museum.rooms > 1 ? `${museum.rooms} rooms` : museum.exhibition;
  return (
    <Link href={`/m/${museum.slug}`} className="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt">
      <span className="block aspect-[4/3] overflow-hidden rounded-sm border border-bone/10 bg-charcoal transition-colors duration-500 group-hover:border-gilt/40">
        {museum.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={museum.coverUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        ) : null}
      </span>
      <span className="mt-5 font-display text-2xl font-light leading-tight text-bone transition-colors group-hover:text-gilt">{museum.name}</span>
      {museum.artist !== museum.name ? <span className="mt-1 text-sm font-light text-bone/65">{museum.artist}</span> : null}
      <span className="mt-2 text-[0.8125rem] font-light text-bone/50 lining-nums">
        {[rooms, works, museum.closesOn ? `until ${dayName(museum.closesOn)}` : null].filter(Boolean).join(" · ")}
      </span>
    </Link>
  );
}
