"use client";

import { useState } from "react";
import AdmireMark from "./AdmireMark";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/**
 * "Admire", with the count. Pressed when the visitor admires the piece; turning
 * it on sends a gilt sheen across the button (not with reduced motion).
 */
export default function AdmireButton({
  admired,
  count,
  title,
  onToggle,
}: {
  admired: boolean;
  count: number;
  /** The piece's title, for the button's name. */
  title: string;
  onToggle: () => void;
}) {
  // a sheen each time it turns on, however it turned on (a click, or after signing in)
  const [seen, setSeen] = useState(admired);
  const [burst, setBurst] = useState(0);
  if (admired !== seen) {
    setSeen(admired);
    if (admired) setBurst((b) => b + 1);
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={admired}
      aria-label={`Admire ${title}, ${count} ${count === 1 ? "admire" : "admires"}`}
      className={`relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full border px-4 py-[0.5625rem] text-gilt-bright transition-colors duration-300 ${
        admired ? "border-gilt/70 bg-gilt/14" : "border-gilt/40 hover:border-gilt/80"
      }`}
    >
      <AdmireMark key={burst} filled={admired} className={burst ? "admire-pop" : ""} />
      <span aria-hidden className="text-ui font-medium leading-5">
        {admired ? "Admired" : "Admire"}
      </span>
      <span aria-hidden className="text-note text-ash lining-nums">
        {compact.format(count)}
      </span>
      {burst ? <span key={`sheen-${burst}`} aria-hidden className="admire-sheen" /> : null}
    </button>
  );
}
