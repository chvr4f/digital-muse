import Link from "next/link";
import { dayName } from "@/lib/exhibition";
import type { Showing } from "@/lib/museums";
import OnWall from "./OnWall";

/** One museum that's open: a piece on its wall, its name, whose it is and what's on. `wide`: the first of a short list. */
export default function MuseumCard({ museum, wide = false }: { museum: Showing; wide?: boolean }) {
  const works = `${museum.works} ${museum.works === 1 ? "work" : "works"}`;
  const rooms = museum.rooms > 1 ? `${museum.rooms} rooms` : museum.exhibition;
  return (
    <Link
      href={`/m/${museum.slug}`}
      className={`group flex h-full overflow-hidden rounded-md border border-bone/12 bg-plaque transition-colors duration-300 hover:border-gilt/45 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt ${
        wide ? "flex-col md:flex-row" : "flex-col"
      }`}
    >
      <span className={`block shrink-0 ${wide ? "aspect-[3/2] md:w-[62%]" : "aspect-[4/3]"}`}>
        <OnWall src={museum.coverUrl} eager={wide} />
      </span>
      <span className={`flex flex-1 flex-col ${wide ? "p-6 md:justify-center md:p-9" : "p-5"}`}>
        <span
          className={`font-display leading-tight text-bone transition-colors group-hover:text-gilt-bright ${wide ? "text-3xl md:text-[2.5rem]" : "text-2xl"}`}
        >
          {museum.name}
        </span>
        {museum.artist !== museum.name ? <span className="mt-1 text-copy text-ash">{museum.artist}</span> : null}
        <span className={`text-ui text-stone lining-nums ${wide ? "mt-5" : "mt-auto pt-3"}`}>
          {[rooms, works, museum.closesOn ? `until ${dayName(museum.closesOn)}` : null].filter(Boolean).join(" · ")}
        </span>
      </span>
    </Link>
  );
}
