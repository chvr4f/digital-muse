"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { hangShow } from "@/app/onboarding/actions";
import type { ArtworkItem, PlacementItem } from "@/app/onboarding/types";
import { ROOM, SLOTS, WALL_LABELS, WALL_LENGTH, isRoomStyle, pictureSize, type RoomStyle, type Wall } from "@/lib/room";
import { FormNotice } from "@/components/auth/fields";
import { StepActions, StepHeader, Thumb } from "./ui";
import type { StepProps } from "./Wizard";

/** Wall colour of each style, for the drawing. */
const WALL_TONE: Record<RoomStyle, { wall: string; floor: string; frame: string; mark: string }> = {
  classic_wood: { wall: "#41201c", floor: "#6b4c31", frame: "#a17f45", mark: "#ece7dd" },
  white_cube: { wall: "#e9e7e2", floor: "#c9c6c0", frame: "#121214", mark: "#5c574f" },
  stone_hall: { wall: "#6a6052", floor: "#151318", frame: "#1a1712", mark: "#ece7dd" },
  dark_gallery: { wall: "#1c1b1f", floor: "#0e0e10", frame: "#121214", mark: "#ece7dd" },
};

const ORDER: Wall[] = ["left", "back", "right", "entrance"];

/** One wall drawn to scale, with its pictures arriving one after another. */
function WallDrawing({
  wall,
  hung,
  tone,
  startIndex,
}: {
  wall: Wall;
  hung: { placement: PlacementItem; artwork: ArtworkItem }[];
  tone: (typeof WALL_TONE)[RoomStyle];
  startIndex: number;
}) {
  const length = WALL_LENGTH[wall];
  return (
    <figure className="flex flex-col gap-3" style={{ width: `${(length / ROOM.depth) * 100}%` }}>
      <div
        className="relative w-full overflow-hidden rounded-[2px] border border-bone/10"
        style={{ aspectRatio: `${length} / ${ROOM.height}`, background: tone.wall }}
      >
        {/* floor line */}
        <div className="absolute inset-x-0 bottom-0 h-[3%]" style={{ background: tone.floor }} />
        {wall === "entrance" ? (
          <div
            className="absolute bottom-0 bg-ink"
            style={{
              left: `${50 - (ROOM.doorWidth / length) * 50}%`,
              width: `${(ROOM.doorWidth / length) * 100}%`,
              height: `${(ROOM.doorHeight / ROOM.height) * 100}%`,
            }}
          />
        ) : null}
        {/* empty slots, faintly */}
        {SLOTS.filter((s) => s.wall === wall && !hung.some((h) => h.placement.wall_slot === s.index)).map((s) => (
          <div
            key={s.index}
            className="absolute border border-dashed border-current opacity-15"
            style={{
              color: tone.mark,
              left: `${s.along * 100}%`,
              top: `${(1 - ROOM.hangY / ROOM.height) * 100}%`,
              width: `${(1.2 / length) * 100}%`,
              height: `${(1.4 / ROOM.height) * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}
        {hung.map(({ placement, artwork }, i) => {
          const slot = SLOTS[placement.wall_slot];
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
                top: `${(1 - ROOM.hangY / ROOM.height) * 100}%`,
                width: `${(size.width / length) * 100}%`,
                height: `${(size.height / ROOM.height) * 100}%`,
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
      <figcaption className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/45">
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
      .filter((p) => SLOTS[p.wall_slot]?.wall === wall)
      .map((placement) => ({ placement, artwork: byId.get(placement.artwork_id)! })),
  }));
  // pieces arrive one after another, wall by wall
  const walls = grouped
    .map((group, i) => ({
      ...group,
      startIndex: grouped.slice(0, i).reduce((n, g) => n + g.hung.length, 0),
    }))
    .filter((w) => w.wall !== "entrance" || w.hung.length > 0);

  const ready = Boolean(result) && !uploading;

  return (
    <div className="flex flex-col items-center">
      <StepHeader
        step={5}
        title={
          <>
            Hanging
            <br />
            <span className="italic">the show.</span>
          </>
        }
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
        <div className="mt-12 flex w-full max-w-4xl flex-col items-center gap-8">
          {walls.map(({ wall, hung, startIndex }) => (
            <WallDrawing key={wall} wall={wall} hung={hung} tone={WALL_TONE[style]} startIndex={startIndex} />
          ))}
          {result?.unhung ? (
            <FormNotice tone="info">
              {result.unhung} piece{result.unhung === 1 ? " waits" : "s wait"} in storage: a Resident museum has one
              room.{" "}
              <Link href="/pricing" className="nav-link text-gilt">
                Become a Curator to open more.
              </Link>
            </FormNotice>
          ) : otherRooms > 0 ? (
            <p className="text-xs font-light text-bone/45">
              The rest hang in {otherRooms} more room{otherRooms === 1 ? "" : "s"}; you&apos;ll find them in your studio.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-12 flex w-full max-w-4xl flex-col gap-8" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="aspect-[22/6] w-full rounded-[2px] bg-bone/5 motion-safe:animate-pulse" />
          ))}
        </div>
      )}

      <StepActions>
        <button type="button" onClick={() => go(4)} disabled={busy} className="btn-ghost">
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
