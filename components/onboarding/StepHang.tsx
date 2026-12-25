"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { hangShow } from "@/app/onboarding/actions";
import type { ArtworkItem, PlacementItem } from "@/app/onboarding/types";
import { HANG_Y, WALL_LABELS, isRoomStyle, pictureSize, roomShape, type RoomShape, type RoomStyle, type Wall } from "@/lib/room";
import { FormNotice, textLink } from "@/components/auth/fields";
import { WALL_ORDER, WALL_TONE } from "@/components/room/tones";
import { backButton, StepActions, StepHeader, Thumb } from "./ui";
import type { StepProps } from "./Wizard";

const ORDER = WALL_ORDER;
/**
 * Walls are drawn to one scale: --plan metres fill the column. On phones that is the longest
 * wall in use; on wider screens they stand side by side, and one short wall stays drawing-sized.
 */
const PLAN = "[--plan:var(--longest)] md:[--plan:var(--together)]";

function planOf(lengths: number[]) {
  const together = lengths.reduce((sum, metres) => sum + metres, 0);
  return { "--longest": Math.max(...lengths, 1), "--together": Math.min(24, Math.max(12, together)) } as CSSProperties;
}

/** One wall drawn to scale, with its pictures arriving one after another. */
function WallDrawing({
  shape,
  wall,
  hung,
  tone,
  startIndex,
}: {
  shape: RoomShape;
  wall: Wall;
  hung: { placement: PlacementItem; artwork: ArtworkItem }[];
  tone: (typeof WALL_TONE)[RoomStyle];
  startIndex: number;
}) {
  const length = shape.walls[wall];
  return (
    <figure className="flex flex-col gap-2.5" style={{ width: `calc((100% + 1.5rem) * ${length} / var(--plan) - 1.5rem)` }}>
      <div
        className="relative w-full overflow-hidden rounded-md border border-bone/10"
        style={{ aspectRatio: `${length} / ${shape.height}`, background: tone.wall }}
      >
        {/* floor line */}
        <div className="absolute inset-x-0 bottom-0 h-[3%]" style={{ background: tone.floor }} />
        {wall === "entrance" ? (
          <div
            className="absolute bottom-0 bg-ink"
            style={{
              left: `${50 - (shape.doorWidth / length) * 50}%`,
              width: `${(shape.doorWidth / length) * 100}%`,
              height: `${(shape.doorHeight / shape.height) * 100}%`,
            }}
          />
        ) : null}
        {/* empty slots, faintly */}
        {shape.slots.filter((s) => s.wall === wall && !hung.some((h) => h.placement.wall_slot === s.index)).map((s) => (
          <div
            key={s.index}
            className="absolute border border-dashed border-current opacity-15"
            style={{
              color: tone.mark,
              left: `${s.along * 100}%`,
              top: `${(1 - HANG_Y / shape.height) * 100}%`,
              width: `${(1.2 / length) * 100}%`,
              height: `${(1.4 / shape.height) * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}
        {hung.map(({ placement, artwork }, i) => {
          const slot = shape.slots[placement.wall_slot];
          const aspect = (artwork.image_width ?? 1) / (artwork.image_height ?? 1);
          const size = pictureSize(slot, aspect, { width: artwork.width_cm, height: artwork.height_cm });
          return (
            <motion.div
              key={placement.id}
              initial={{ opacity: 0, y: 36, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.25 + (startIndex + i) * 0.11, type: "spring", stiffness: 140, damping: 18 }}
              className="absolute"
              style={{
                left: `${slot.along * 100}%`,
                top: `${(1 - HANG_Y / shape.height) * 100}%`,
                width: `${(size.width / length) * 100}%`,
                height: `${(size.height / shape.height) * 100}%`,
                translate: "-50% -50%",
              }}
            >
              <div
                className="h-full w-full p-[3px] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.6)]"
                style={{ background: tone.frame }}
              >
                <Thumb src={artwork.thumb_url ?? artwork.image_url} alt={artwork.title ?? "Untitled"} className="h-full w-full object-cover" />
              </div>
            </motion.div>
          );
        })}
      </div>
      <figcaption className="text-ui text-ash">
        {WALL_LABELS[wall]}
        {hung.length ? ` · ${hung.length} piece${hung.length === 1 ? "" : "s"}` : ""}
      </figcaption>
    </figure>
  );
}

export default function StepHang({ museum, artworks, rooms, placements, setHanging, queue, go, busy }: StepProps) {
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const uploading = items.filter((it) => it.status !== "error").length;
  const [result, setResult] = useState<{ unhung: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  // hang once every upload has landed (StrictMode runs effects twice: the ref keeps it to one call)
  useEffect(() => {
    if (uploading || started.current) return;
    started.current = true;
    hangShow().then((res) => {
      if (res.ok) {
        setHanging(res.rooms, res.placements);
        setResult({ unhung: res.unhung });
      } else {
        setError(res.error);
        started.current = false;
      }
    });
  }, [uploading, setHanging]);

  const savedStyle = museum?.room_style;
  const style: RoomStyle = isRoomStyle(savedStyle) ? savedStyle : "classic_wood";
  const room = rooms[0];
  const shape = roomShape(room?.size);
  const byId = new Map(artworks.map((a) => [a.id, a]));
  const roomPlacements = room
    ? placements
        .filter((p) => p.room_id === room.id && byId.has(p.artwork_id))
        .sort((a, b) => a.wall_slot - b.wall_slot)
    : [];
  const otherRooms = rooms.length - 1;

  const grouped = ORDER.map((wall) => ({
    wall,
    hung: roomPlacements
      .filter((p) => shape.slots[p.wall_slot]?.wall === wall)
      .map((placement) => ({ placement, artwork: byId.get(placement.artwork_id)! })),
  }));
  // pieces arrive one after another, wall by wall
  const walls = grouped
    .map((group, i) => ({
      ...group,
      startIndex: grouped.slice(0, i).reduce((n, g) => n + g.hung.length, 0),
    }))
    .filter((w) => w.hung.length > 0);

  const ready = Boolean(result) && !uploading;

  return (
    <div className="flex flex-1 flex-col">
      <StepHeader
        title="Hanging the show."
        lede={
          ready
            ? `${roomPlacements.length} piece${roomPlacements.length === 1 ? "" : "s"} on the walls of ${room?.name ?? "your first room"}, spaced around the room in the order you uploaded them. You can rearrange everything from your studio.`
            : uploading
              ? `Waiting for ${uploading} more upload${uploading === 1 ? "" : "s"} to arrive…`
              : "Measuring the walls…"
        }
      />

      {error ? (
        <div className="mt-8 w-full max-w-md">
          <FormNotice>{error}</FormNotice>
        </div>
      ) : null}

      {ready ? (
        <div className={`mb-12 mt-10 flex w-full flex-wrap items-end gap-x-6 gap-y-8 ${PLAN}`} style={planOf(walls.map(({ wall }) => shape.walls[wall]))}>
          {walls.map(({ wall, hung, startIndex }) => (
            <WallDrawing key={wall} shape={shape} wall={wall} hung={hung} tone={WALL_TONE[style]} startIndex={startIndex} />
          ))}
          {result?.unhung ? (
            <div className="basis-full">
              <FormNotice tone="info">
                {result.unhung} piece{result.unhung === 1 ? " waits" : "s wait"} in storage: a Resident museum has one
                room.{" "}
                <Link href="/pricing" className={textLink}>
                  Become a Curator to open more.
                </Link>
              </FormNotice>
            </div>
          ) : otherRooms > 0 ? (
            <p className="basis-full text-ui text-ash">
              The rest hang in {otherRooms} more room{otherRooms === 1 ? "" : "s"}; you&apos;ll find them in your studio.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mb-12 mt-10 flex w-full flex-col gap-8" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="aspect-[22/6] w-full rounded-md bg-bone/5 motion-safe:animate-pulse" />
          ))}
        </div>
      )}

      <StepActions>
        <button type="button" onClick={() => go(4)} disabled={busy} className={backButton}>
          Back
        </button>
        <button
          type="button"
          onClick={() => go(6)}
          disabled={busy || !ready || roomPlacements.length === 0}
          className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Walk through it
        </button>
      </StepActions>
    </div>
  );
}
