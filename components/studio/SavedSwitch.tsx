"use client";

import { useState } from "react";
import { setMuseumSwitch } from "@/app/studio/actions";
import { FormNotice } from "@/components/auth/fields";
import { Switch } from "./ui";

/** A switch that saves as it's flipped, and flips back if that fails. */
export default function SavedSwitch({
  field,
  on: initial,
  label,
  hint,
}: {
  field: "is_listed" | "guest_signatures";
  on: boolean;
  label: string;
  hint: string;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flip = async () => {
    const next = !on;
    setOn(next);
    setError(null);
    setBusy(true);
    const result = await setMuseumSwitch({ [field]: next }).catch(() => null);
    setBusy(false);
    if (result?.ok) return;
    setOn(!next);
    setError(result?.error ?? "Couldn't reach the studio. Check your connection and try again.");
  };
  return (
    <div className="flex flex-col gap-3">
      <Switch checked={on} onClick={flip} disabled={busy} label={label} hint={hint} />
      {error ? <FormNotice>{error}</FormNotice> : null}
    </div>
  );
}

/** Whether the museum appears among the museums on Muse. Off until the artist chooses it. */
export function ListedSwitch({ on }: { on: boolean }) {
  return (
    <SavedSwitch
      field="is_listed"
      on={on}
      label="Listed on Muse"
      hint="While it's open, your museum appears on the Now Showing page, where visitors find new artists. Off, only people with your link find it."
    />
  );
}
