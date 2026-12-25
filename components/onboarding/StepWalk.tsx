"use client";

import { isRoomStyle, roomShape } from "@/lib/room";
import Room3D from "@/components/room/Room3D";
import type { RoomPictureData } from "@/components/room/RoomScene";
import type { StepProps } from "./Wizard";

export default function StepWalk({ museum, artworks, rooms, placements, go, busy }: StepProps) {
  const savedStyle = museum?.room_style;
  const style = isRoomStyle(savedStyle) ? savedStyle : "classic_wood";
  const room = rooms[0];
  const byId = new Map(artworks.map((a) => [a.id, a]));

  const pictures: RoomPictureData[] = room
    ? placements.flatMap((p) => {
        const art = byId.get(p.artwork_id);
        if (p.room_id !== room.id || !art) return [];
        return [
          {
            id: art.id,
            url: art.image_url,
            aspect: (art.image_width ?? 1) / (art.image_height ?? 1),
            slot: p.wall_slot,
            widthCm: art.width_cm,
            heightCm: art.height_cm,
          },
        ];
      })
    : [];

  return (
    <div className="relative h-full w-full">
      <Room3D style={style} size={roomShape(room?.size).id} pictures={pictures} label={`${museum?.name ?? "Your museum"}, ${room?.name ?? "first room"}`} />

      {/* title, under the header */}
      <div className="pointer-events-none absolute left-5 top-(--header-h) max-w-sm pt-4 md:left-10 xl:left-12">
        <h1 className="headline text-scrim text-bone" style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.8rem)" }}>
          Take the first walk.
        </h1>
        <p className="text-scrim mt-3 text-copy leading-relaxed text-bone/90">
          {museum?.name}, as your visitors will see it. Drag to look around; scroll or use the arrow keys to walk.
        </p>
      </div>

      <div className="absolute inset-x-5 bottom-24 flex items-center justify-between gap-3 sm:inset-x-auto sm:right-6 lg:bottom-auto lg:right-10 lg:top-(--header-h) lg:pt-4 xl:right-12">
        {/* the full ghost button doesn't fit beside the main one on a phone */}
        <button
          type="button"
          onClick={() => go(5)}
          disabled={busy}
          className="text-scrim px-2 py-3 text-ui font-medium text-bone/75 transition-colors hover:text-bone sm:hidden"
        >
          Back
        </button>
        <span className="hidden sm:contents">
          <button type="button" onClick={() => go(5)} disabled={busy} className="btn-ghost bg-ink/75">
            Back
          </button>
        </span>
        <button type="button" onClick={() => go(7)} disabled={busy} className="btn-primary">
          Open the doors
        </button>
      </div>
    </div>
  );
}
