"use client";

import { ROOM_SIZES, type RoomSize } from "@/lib/room";
import { fieldLabel } from "./ui";

/** The three room sizes, each with its floor plan drawn to one scale and how many pieces it takes. */
export default function SizePicker({
  value,
  hung = 0,
  busy = false,
  onChange,
  name = "room-size",
}: {
  value: RoomSize;
  /** Pieces on the walls: a room with fewer places can't be chosen. */
  hung?: number;
  busy?: boolean;
  onChange: (size: RoomSize) => void;
  name?: string;
}) {
  const deepest = Math.max(...ROOM_SIZES.map((r) => r.depth));
  return (
    <fieldset disabled={busy} className="flex flex-col gap-2">
      <legend className={`${fieldLabel} mb-2`}>Room size</legend>
      <div className="grid grid-cols-3 gap-2">
        {ROOM_SIZES.map((r) => {
          const full = r.slots.length < hung;
          const on = r.id === value;
          return (
            <label
              key={r.id}
              title={full ? `${hung} pieces hang here; a ${r.name.toLowerCase()} takes ${r.slots.length}.` : r.blurb}
              className={`flex min-h-11 items-center gap-2.5 rounded-md border px-3 py-1.5 transition-colors has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gilt ${
                on ? "border-gilt bg-gilt/10" : full ? "cursor-not-allowed border-bone/10 opacity-40" : "cursor-pointer border-bone/20 hover:border-bone/40"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={r.id}
                checked={on}
                disabled={full}
                onChange={() => onChange(r.id)}
                className="sr-only"
              />
              <svg viewBox={`0 0 ${deepest} ${deepest}`} className="h-6 w-6 shrink-0 max-sm:hidden" aria-hidden>
                <path
                  d={`M${deepest / 2 - r.doorWidth / 2} ${deepest / 2 + r.depth / 2}H${deepest / 2 - r.width / 2}V${deepest / 2 - r.depth / 2}H${deepest / 2 + r.width / 2}V${deepest / 2 + r.depth / 2}H${deepest / 2 + r.doorWidth / 2}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.3}
                  className={on ? "text-gilt" : "text-stone"}
                />
              </svg>
              <span className="flex flex-col leading-tight">
                <span className={`text-ui font-medium leading-tight ${on ? "text-gilt-bright" : "text-bone"}`}>{r.name}</span>
                <span className="whitespace-nowrap text-note leading-tight text-stone lining-nums">{r.slots.length} places</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
