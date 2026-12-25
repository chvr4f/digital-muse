import type { ReactNode } from "react";

/** A number with its name and a line about it. Spans three shared rows, so in a grid the numbers line up however the labels wrap. */
export default function Stat({ label, value, note }: { label: string; value: string; note: ReactNode }) {
  return (
    <div className="row-span-3 grid grid-rows-subgrid gap-2 rounded-sm border border-bone/10 bg-[#141210]/40 p-4 sm:p-5">
      <span className="text-[0.75rem] uppercase tracking-[0.2em] text-bone/45 sm:tracking-[0.3em]">{label}</span>
      <span className="font-display text-3xl font-light leading-none text-bone lining-nums sm:text-4xl">{value}</span>
      <span className="text-[0.75rem] font-light text-bone/45 lining-nums">{note}</span>
    </div>
  );
}
