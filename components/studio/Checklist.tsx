"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { dismissNudge } from "@/app/studio/actions";
import type { Readiness } from "@/lib/readiness";
import { FormNotice } from "@/components/auth/fields";
import Icon from "@/components/ui/Icon";
import { useOpenDoors } from "./OpenDoors";
import { ProgressLine, textButton } from "./ui";
import { useMuseumOpen } from "./useMuseumOpen";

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

  const left = readiness.items.filter((item) => !item.done);
  const done = readiness.items.filter((item) => item.done);

  return (
    <section aria-labelledby="checklist-title" className="flex flex-col gap-5 rounded-md border border-gilt/30 bg-gilt/[0.05] p-5 md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="checklist-title" className="font-display text-[1.75rem] leading-tight text-bone">
          {ready ? "Ready for visitors." : published ? "What visitors still miss" : "Before the doors open"}
        </h2>
        <div className="flex w-full flex-col gap-2 sm:w-44">
          <p className="text-note text-ash lining-nums sm:text-right">
            {readiness.done} of {readiness.total} done
          </p>
          <ProgressLine value={readiness.done / readiness.total} />
        </div>
      </div>

      {left.length ? (
        <ol className="flex flex-col divide-y divide-bone/10 border-y border-bone/10">
          {left.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
              <div className="min-w-0">
                <p className="text-base font-medium text-bone">
                  <span className="sr-only">To do: </span>
                  {item.title}
                </p>
                <p className="mt-0.5 max-w-2xl text-ui text-ash">{item.detail}</p>
              </div>
              <Link href={item.href} className="btn-ghost btn-compact shrink-0 self-start sm:self-center">
                {item.cta}
                <span className="sr-only">: {item.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : null}
      {done.length ? (
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {done.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-ui text-stone">
              <Icon name="check" className="h-4 w-4 text-gilt" />
              <span className="sr-only">Done: </span>
              {item.title}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ui text-ash">
          {isOpen
            ? "Your museum is open. Each step you finish shows to the next visitor."
            : ready
              ? "Everything is in place. Open the doors when you're ready."
              : "Only you can see your museum until you open it. You can open now and finish later."}
        </p>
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
