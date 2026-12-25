"use client";

import { useState, type KeyboardEvent } from "react";
import { saveRoomStyle } from "@/app/onboarding/actions";
import { ROOM_STYLES, isRoomStyle, type RoomStyle } from "@/lib/room";
import { FormNotice } from "@/components/auth/fields";
import Icon from "@/components/ui/Icon";
import { backButton, StepActions, StepHeader, Thumb } from "./ui";
import type { StepProps } from "./Wizard";

export default function StepStyle({ museum, setMuseum, go, busy }: StepProps) {
  const saved = museum?.room_style;
  const [choice, setChoice] = useState<RoomStyle>(isRoomStyle(saved) ? saved : "classic_wood");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setSaving(true);
    const result = await saveRoomStyle(choice).finally(() => setSaving(false));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMuseum(result.museum);
    await go(5, { saved: true });
  };

  // a radio group: arrow keys move the choice
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = ROOM_STYLES.findIndex((s) => s.id === choice);
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = ROOM_STYLES[(i + delta + ROOM_STYLES.length) % ROOM_STYLES.length];
    setChoice(next.id);
    document.getElementById(`style-${next.id}`)?.focus();
  };

  return (
    <div className="flex flex-1 flex-col">
      <StepHeader
        title="Choose the room."
        lede="The walls, floor and light your work will hang in. You can change it whenever you like."
      />

      <div
        role="radiogroup"
        aria-label="Room style"
        onKeyDown={onKeyDown}
        className="mb-10 mt-10 grid w-full gap-5 sm:grid-cols-2"
      >
        {ROOM_STYLES.map((style) => {
          const selected = style.id === choice;
          return (
            <div
              key={style.id}
              id={`style-${style.id}`}
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setChoice(style.id)}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  setChoice(style.id);
                }
              }}
              className={`group cursor-pointer overflow-hidden rounded-md bg-plaque text-left outline-2 transition-[outline-color] duration-200 focus-visible:outline-gilt-bright ${
                selected ? "outline-gilt" : "outline-bone/12 hover:outline-bone/35"
              }`}
            >
              <div className="relative aspect-[3/2] overflow-hidden bg-charcoal">
                <Thumb
                  src={style.preview}
                  alt={`Preview of the ${style.name} room`}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                {selected ? (
                  <span aria-hidden className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-gilt text-ink">
                    <Icon name="check" className="h-4 w-4" />
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col gap-1 px-5 py-4">
                <p className="font-display text-2xl leading-tight text-bone">{style.name}</p>
                <p className="text-ui leading-relaxed text-ash">{style.blurb}</p>
              </div>
            </div>
          );
        })}
      </div>

      <StepActions note={error ? <FormNotice>{error}</FormNotice> : null}>
        <button type="button" onClick={() => go(3)} disabled={busy || saving} className={backButton}>
          Back
        </button>
        <button type="button" onClick={save} disabled={busy || saving} className="btn-primary disabled:opacity-60">
          {saving ? "Saving…" : "Hang the show"}
        </button>
      </StepActions>
    </div>
  );
}
