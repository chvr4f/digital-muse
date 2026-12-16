"use client";

import { useState, type KeyboardEvent } from "react";
import { saveRoomStyle } from "@/app/onboarding/actions";
import { ROOM_STYLES, isRoomStyle, type RoomStyle } from "@/lib/room";
import { FormNotice } from "@/components/auth/fields";
import { StepActions, StepHeader, Thumb } from "./ui";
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
    <div className="flex flex-col items-center">
      <StepHeader
        step={4}
        title={
          <>
            Choose
            <br />
            <span className="italic">the room.</span>
          </>
        }
        lede="The walls, floor and light your work will hang in. You can change it whenever you like."
      />

      <div
        role="radiogroup"
        aria-label="Room style"
        onKeyDown={onKeyDown}
        className="mt-12 grid w-full gap-5 sm:grid-cols-2"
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
              className={`group cursor-pointer overflow-hidden rounded-sm border bg-[#141210]/70 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gilt ${
                selected ? "border-gilt/80 shadow-[0_12px_40px_-12px_rgba(189,145,96,0.45)]" : "border-bone/10 hover:border-bone/30"
              }`}
            >
              <div className="relative aspect-[3/2] overflow-hidden bg-charcoal">
                <Thumb
                  src={style.preview}
                  alt={`Preview of the ${style.name} room`}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                {selected ? (
                  <span className="absolute right-3 top-3 rounded-full border border-gilt/70 bg-ink/70 px-3 py-1 text-[0.5625rem] uppercase tracking-[0.3em] text-gilt">
                    Chosen
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col gap-2 px-5 py-4">
                <p className={`text-[0.6875rem] uppercase tracking-[0.32em] ${selected ? "text-gilt" : "text-bone/80"}`}>
                  {style.name}
                </p>
                <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">{style.blurb}</p>
              </div>
            </div>
          );
        })}
      </div>

      <StepActions note={error ? <div className="w-full max-w-md"><FormNotice>{error}</FormNotice></div> : null}>
        <button type="button" onClick={() => go(3)} disabled={busy || saving} className="btn-ghost">
          Back
        </button>
        <button type="button" onClick={save} disabled={busy || saving} className="btn-primary disabled:opacity-60">
          {saving ? "Saving…" : "Hang the show"}
        </button>
      </StepActions>
    </div>
  );
}
