import type { CSSProperties } from "react";
import type { HungPiece } from "@/lib/hung";
import type { RoomStyle } from "@/lib/room";
import { WALL_TONE } from "./tones";

/** The part of the drawing the floor takes, and where the pictures' centres hang. */
const FLOOR = 0.1;
const HANG = 0.46;

/**
 * A room's wall drawn flat: its own colour, and what hangs on it side by side at the pictures'
 * real sizes, so a sketch is small beside a canvas. Its height is the CSS variable --wall-h.
 * `natural` makes it as wide as the hang needs; otherwise it fills its box and the rest is cut off.
 */
export default function HungWall({
  style,
  pieces,
  natural = false,
  className = "",
}: {
  style: RoomStyle;
  pieces: HungPiece[];
  natural?: boolean;
  className?: string;
}) {
  const tone = WALL_TONE[style];
  const bright = style === "white_cube";
  // how many metres of wall the drawing is tall: enough for the largest picture, never so much that all look lost
  const metres = Math.max(1.5, ...pieces.map((p) => p.height / 0.62));
  const wall: CSSProperties = {
    height: "var(--wall-h)",
    background: `linear-gradient(180deg, rgb(0 0 0 / ${bright ? 0.05 : 0.3}), transparent 45%), ${tone.wall}`,
  };
  return (
    <div aria-hidden className={`relative overflow-hidden ${natural ? "w-max min-w-full" : "w-full"} ${className}`} style={wall}>
      <div
        className="absolute inset-x-0 bottom-0 border-t"
        style={{
          height: `${FLOOR * 100}%`,
          borderColor: bright ? "rgb(0 0 0 / 0.14)" : "rgb(0 0 0 / 0.5)",
          background: `linear-gradient(180deg, rgb(0 0 0 / ${bright ? 0.1 : 0.45}), transparent 70%), ${tone.floor}`,
        }}
      />
      {pieces.length ? (
        <div
          className={`absolute inset-x-0 flex -translate-y-1/2 items-center ${natural ? "static" : "justify-[safe_center]"}`}
          style={{
            top: `${HANG * 100}%`,
            gap: "calc(var(--wall-h) * 0.15)",
            padding: "0 calc(var(--wall-h) * 0.18)",
            ...(natural ? { position: "relative" } : null),
          }}
        >
          {pieces.map((p) => (
            <span
              key={p.id}
              className="relative block shrink-0"
              style={{ height: `calc(var(--wall-h) * ${(p.height / metres).toFixed(4)})`, aspectRatio: String(p.aspect) }}
            >
              {/* the lamp over it */}
              <span
                className="absolute -inset-x-[22%] -bottom-[18%] -top-[34%]"
                style={{ background: `radial-gradient(closest-side, rgb(255 224 176 / ${bright ? 0.35 : 0.2}), transparent)` }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="relative h-full w-full object-cover"
                style={{
                  boxShadow: `0 0 0 3px ${tone.frame}, 0 0 0 3.5px rgb(0 0 0 / 0.35), 0 10px 18px -4px rgb(0 0 0 / ${bright ? 0.35 : 0.65})`,
                }}
              />
            </span>
          ))}
        </div>
      ) : (
        // an empty frame, where the first picture would go
        <span
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 border-[3px] border-dashed opacity-60"
          style={{ top: `${HANG * 100}%`, height: "42%", aspectRatio: "0.8", borderColor: tone.frame === "#121214" ? tone.mark : tone.frame }}
        />
      )}
    </div>
  );
}
