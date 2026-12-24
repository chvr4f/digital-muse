"use client";

import { useState, type ReactNode } from "react";
import { FormNotice } from "@/components/auth/fields";
import Confirm from "./Confirm";
import { Switch } from "./ui";
import { useMuseumOpen } from "./useMuseumOpen";

/**
 * Opening the doors: at once when the museum is ready; when it isn't, after a
 * word about what visitors would find missing. It warns and never refuses.
 * Closing never asks.
 */
export function useOpenDoors({
  gaps,
  onChange,
  afterword = "Open now and finish as you go, or finish first: the checklist on Studio home takes you through each one.",
}: {
  /** What visitors would meet missing (see lib/readiness). */
  gaps: string[];
  onChange: (open: boolean) => void;
  afterword?: ReactNode;
}) {
  const [asking, setAsking] = useState(false);

  const request = (open: boolean) => {
    if (open && gaps.length) setAsking(true);
    else onChange(open);
  };

  const dialog = (
    <Confirm
      open={asking}
      tone="go"
      title="Open the doors now?"
      confirmLabel="Open anyway"
      cancelLabel="Finish first"
      onConfirm={() => {
        setAsking(false);
        onChange(true);
      }}
      onCancel={() => setAsking(false)}
    >
      <p>Visitors who walk in now will find:</p>
      <ul className="mt-3 flex flex-col gap-2">
        {gaps.map((gap) => (
          <li key={gap} className="flex items-baseline gap-3 text-bone/80">
            <span aria-hidden className="h-px w-3 shrink-0 translate-y-[-0.2em] bg-gilt/70" />
            {gap}
          </li>
        ))}
      </ul>
      <p className="mt-4">{afterword}</p>
    </Confirm>
  );

  return { request, dialog };
}

/** The "Open to visitors" switch, with the warning above when the museum isn't ready. */
export function OpenSwitch({ published, gaps }: { published: boolean; gaps: string[] }) {
  const { isOpen, pending, error, set } = useMuseumOpen(published);
  const doors = useOpenDoors({ gaps, onChange: set });
  return (
    <div className="flex flex-col gap-3">
      <Switch
        checked={isOpen}
        onClick={() => doors.request(!isOpen)}
        disabled={pending}
        label={pending ? "Saving…" : isOpen ? "Open to visitors" : "Closed: private preview"}
        hint={isOpen ? "Anyone with the link can walk in." : "Only you can see it until you open it."}
      />
      {error ? <FormNotice>{error}</FormNotice> : null}
      {doors.dialog}
    </div>
  );
}
