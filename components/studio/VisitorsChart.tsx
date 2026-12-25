"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { scale, type Column } from "@/lib/visitorReport";

/**
 * Visitors day by day (or week by week) as thin gilt columns. Hovering, or the arrow keys,
 * reads one out; the same numbers are in a table below for anyone who'd rather have that.
 */
export default function VisitorsChart({ columns, what, unit }: { columns: Column[]; what: string; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  const { top, lines } = scale(Math.max(...columns.map((c) => c.value)));
  const peak = columns.reduce((best, c, i) => (c.value > columns[best].value ? i : best), 0);
  const last = columns.length - 1;
  const picked = at === null ? null : columns[at];
  // first, middle and last are enough to read the dates by
  const marks = [...new Set([0, Math.round(last / 2), last])];
  const centre = (i: number) => ((i + 0.5) / columns.length) * 100;

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * columns.length);
    setAt(Math.max(0, Math.min(last, i)));
  };
  const onKey = (e: KeyboardEvent) => {
    const from = at ?? last + 1;
    const to =
      e.key === "ArrowLeft" ? from - 1 : e.key === "ArrowRight" ? (at ?? -1) + 1 : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (e.key === "Escape") setAt(null);
    if (to === null) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };

  return (
    <figure className="flex flex-col gap-4">
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="relative h-48 w-6 text-right text-[0.75rem] text-bone/40 tabular-nums lining-nums">
          {lines.map((n) => (
            <span key={n} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(n / top) * 100}%` }}>
              {n}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={`${what}. Use the arrow keys to read each ${unit}.`}
          onPointerMove={follow}
          onPointerDown={follow}
          onPointerLeave={() => setAt(null)}
          onKeyDown={onKey}
          onBlur={() => setAt(null)}
          className="relative h-48 touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt"
        >
          {lines.map((n) => (
            <span
              key={n}
              aria-hidden
              className={`absolute inset-x-0 h-px ${n ? "bg-bone/8" : "bg-bone/20"}`}
              style={{ bottom: `${(n / top) * 100}%` }}
            />
          ))}
          <div aria-hidden className="absolute inset-0 flex items-end">
            {columns.map((c, i) => (
              <span key={c.key} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                <span
                  className={`w-full max-w-6 rounded-t-[4px] transition-colors duration-150 ${
                    i === at ? "bg-[#e3bd8c]" : at === null ? "bg-gilt" : "bg-gilt/60"
                  }`}
                  style={{ height: `${(c.value / top) * 100}%`, minHeight: c.value ? 2 : 0 }}
                />
              </span>
            ))}
          </div>
          {/* the busiest one carries its number; the rest are read off the scale, by pointing, or in the table */}
          {columns[peak].value && at === null ? (
            <span
              aria-hidden
              className="absolute mb-1 -translate-x-1/2 bg-[#12100e] px-1 text-xs leading-none text-bone/80 lining-nums"
              style={{ left: `${centre(peak)}%`, bottom: `${(columns[peak].value / top) * 100}%` }}
            >
              {columns[peak].value}
            </span>
          ) : null}
          {picked && at !== null ? (
            <span
              aria-hidden
              className="pointer-events-none absolute z-10 flex w-max flex-col gap-0.5 rounded-sm border border-bone/15 bg-[#1b1815] px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
              style={{
                // leans away from the nearer edge, so it never leaves the chart
                left: `${centre(at)}%`,
                transform: `translateX(-${centre(at).toFixed(1)}%)`,
                bottom: `calc(${(picked.value / top) * 100}% + 0.5rem)`,
              }}
            >
              <strong className="text-sm font-medium text-bone lining-nums">
                {picked.value} {picked.value === 1 ? "visitor" : "visitors"}
              </strong>
              <span className="text-xs font-light text-bone/60 lining-nums">{picked.name}</span>
            </span>
          ) : null}
        </div>
        <span />
        <div aria-hidden className="relative mt-2 h-4 text-[0.75rem] text-bone/40 lining-nums">
          {marks.map((i) => (
            <span
              key={i}
              className="absolute whitespace-nowrap leading-none"
              style={i === 0 ? { left: 0 } : i === last ? { right: 0 } : { left: `${centre(i)}%`, transform: "translateX(-50%)" }}
            >
              {columns[i].label}
            </span>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {picked ? `${picked.name}: ${picked.value}` : ""}
      </p>
      <details className="group text-sm font-light text-bone/60">
        <summary className="inline-block cursor-pointer py-2 text-[0.75rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone">
          <span className="group-open:hidden">Show as a table</span>
          <span className="hidden group-open:inline">Hide the table</span>
        </summary>
        <div className="mt-2 max-h-72 overflow-y-auto border-t border-bone/10">
          <table className="w-full text-left lining-nums">
            <caption className="sr-only">{what}</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">{unit === "day" ? "Day" : "Week"}</th>
                <th scope="col">Visitors</th>
              </tr>
            </thead>
            <tbody>
              {[...columns].reverse().map((c) => (
                <tr key={c.key} className="border-b border-bone/8">
                  <th scope="row" className="py-2 font-light">
                    {c.name}
                  </th>
                  <td className="py-2 text-right tabular-nums text-bone/85">{c.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
