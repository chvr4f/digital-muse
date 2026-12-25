import Link from "next/link";
import { datesLine, dayName } from "@/lib/exhibition";
import type { OtherShow } from "./types";

/** What opens next and what has closed: names and dates, with a way into the past ones. */
export default function Programme({ slug, coming, past }: { slug: string; coming: OtherShow[]; past: OtherShow[] }) {
  if (!coming.length && !past.length) return null;
  const heading = "text-[0.625rem] uppercase tracking-[0.3em] text-bone/45";
  return (
    <div className="flex flex-col gap-5">
      {coming.length ? (
        <div className="flex flex-col gap-2">
          <h3 className={heading}>Opening next</h3>
          <ul className="flex flex-col gap-1.5">
            {coming.map((show) => (
              <li key={show.id} className="flex items-baseline justify-between gap-4 text-[0.875rem] font-light">
                <span className="min-w-0 truncate text-bone/90">{show.name}</span>
                <span className="shrink-0 text-xs text-bone/50">{dayName(show.opensOn!)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {past.length ? (
        <div className="flex flex-col gap-2">
          <h3 className={heading}>Past exhibitions</h3>
          <ul className="flex max-h-[18vh] flex-col gap-1.5 overflow-y-auto overscroll-contain">
            {past.map((show) => (
              <li key={show.id} className="flex items-baseline justify-between gap-4 text-[0.875rem] font-light">
                <Link
                  href={`/m/${slug}?show=${show.id}`}
                  prefetch={false}
                  className="min-w-0 truncate text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone"
                >
                  {show.name}
                </Link>
                <span className="shrink-0 text-xs text-bone/50">{datesLine(show)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
