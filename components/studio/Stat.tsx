import type { ReactNode } from "react";

/**
 * A number with its name and a line about it. Spans three shared rows, so in a grid the numbers
 * line up however the labels wrap. `aside` stands beside the number (a week's line).
 */
export default function Stat({ label, value, note, aside }: { label: ReactNode; value: string; note: ReactNode; aside?: ReactNode }) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-1.5">
      <span className="text-ui font-medium text-ash">{label}</span>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <span className="whitespace-nowrap font-display text-[2.1rem] leading-[0.95] sm:text-[2.75rem] text-bone lining-nums">{value}</span>
        {aside}
      </div>
      <span className="text-note text-stone lining-nums">{note}</span>
    </div>
  );
}
