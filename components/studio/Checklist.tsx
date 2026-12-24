"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { dismissNudge } from "@/app/studio/actions";
import type { Readiness } from "@/lib/readiness";
import { FormNotice } from "@/components/auth/fields";
import { useOpenDoors } from "./OpenDoors";
import { ProgressLine, textButton } from "./ui";
import { useMuseumOpen } from "./useMuseumOpen";

function Mark({ done }: { done: boolean }) {
  return done ? (
    <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gilt/90 text-ink">
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5">
        <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  ) : (
    <span aria-hidden className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-bone/30" />
  );
}

/**
 * "Before the doors open": what the museum still needs, with progress, ending in
 * opening it. Once the museum is open, the same list names what visitors still
 * miss, and can be put away.
 */
export default function Checklist({ readiness, published }: { readiness: Readiness; published: boolean }) {
  const { isOpen, pending, error, set } = useMuseumOpen(published);
  const doors = useOpenDoors({ gaps: readiness.gaps, onChange: set });
  const [hidden, setHidden] = useState(false);
  const [, startTransition] = useTransition();
  if (hidden) return null;

  const ready = readiness.done === readiness.total;
  const hide = () => {
    setHidden(true);
    startTransition(async () => {
      const result = await dismissNudge("checklist");
      if (!result.ok) setHidden(false);
    });
  };

  return (
    <section
      aria-labelledby="checklist-title"
      className="-mt-4 flex flex-col gap-6 rounded-sm border border-gilt/25 bg-[#141210]/60 p-6 backdrop-blur-md md:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="museum-label">{published ? "Open to visitors" : "Before the doors open"}</p>
          <h2 id="checklist-title" className="font-display text-3xl font-light text-bone">
            {ready ? "Ready for visitors." : published ? "What visitors still miss" : "Get your museum ready"}
          </h2>
        </div>
        <div className="flex min-w-40 flex-col gap-2 sm:items-end">
          <p className="text-[0.8125rem] font-light text-bone/70 lining-nums">
            {readiness.done} of {readiness.total} done
          </p>
          <ProgressLine value={readiness.done / readiness.total} />
        </div>
      </div>

      <ol className="flex flex-col">
        {readiness.items.map((item) => (
          <li key={item.id} className="flex flex-col gap-3 border-t border-bone/10 py-4 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <Mark done={item.done} />
              <div className="flex min-w-0 flex-col gap-1">
                <p className={`text-[0.9375rem] font-light ${item.done ? "text-bone/60" : "text-bone"}`}>
                  <span className="sr-only">{item.done ? "Done: " : "To do: "}</span>
                  {item.title}
                </p>
                <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">{item.detail}</p>
              </div>
            </div>
            {item.done ? null : (
              <Link href={item.href} className="btn-ghost btn-compact shrink-0 self-start max-sm:ml-9 sm:self-center">
                {item.cta}
                <span className="sr-only">: {item.title}</span>
              </Link>
            )}
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 border-t border-bone/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
        {isOpen ? (
          <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">
            Your museum is open. Each step you finish shows to the next visitor.
          </p>
        ) : (
          <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">
            {ready
              ? "Everything is in place. Open the doors when you're ready."
              : "Only you can see your museum until you open it. You can open now and finish later."}
          </p>
        )}
        {isOpen ? (
          <button type="button" onClick={hide} className={`${textButton} shrink-0 self-start sm:self-center`}>
            Hide this list
          </button>
        ) : (
          <button
            type="button"
            onClick={() => doors.request(true)}
            disabled={pending}
            className="btn-primary btn-compact shrink-0 self-start disabled:opacity-60 sm:self-center"
          >
            {pending ? "Opening…" : "Open the doors"}
          </button>
        )}
      </div>
      {error ? <FormNotice>{error}</FormNotice> : null}
      {doors.dialog}
    </section>
  );
}
