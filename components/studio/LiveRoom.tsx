"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { EYE_Y, pictureSize, roomShape, viewpointFor, type RoomSize, type RoomStyle } from "@/lib/room";
import KeepContext from "@/components/room/KeepContext";
import RoomScene, { type RoomPictureData } from "@/components/room/RoomScene";
import { Walk, WalkRig, insidePath } from "@/components/room/walk";

const FOV = 62;

/**
 * The room in 3D beside the plan, following the hang: when something changes at a place
 * the camera walks over to it. It draws only while something moves. Give it a key that
 * changes with the size: another room needs another canvas.
 */
export default function LiveRoom({
  style,
  size,
  pictures,
  focus,
}: {
  style: RoomStyle;
  size: RoomSize;
  pictures: RoomPictureData[];
  /** The place to look at; a new object each time, so the same place can be shown again. */
  focus: { slot: number } | null;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const room = roomShape(size);
  const [walk] = useState(() => new Walk(reducedMotion, { progress: 0, yaw: 0 }, insidePath(room)));
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(pictures);
  useEffect(() => {
    latest.current = pictures;
  }, [pictures]);

  useEffect(() => {
    const slot = focus ? room.slots[focus.slot] : undefined;
    if (!slot) return;
    const here = latest.current.find((p) => p.slot === slot.index);
    const el = box.current;
    const aspect = el ? el.clientWidth / Math.max(1, el.clientHeight) : 1.6;
    const hung = here
      ? pictureSize(slot, here.aspect, { width: here.widthCm ?? null, height: here.heightCm ?? null })
      : { width: 1.6, height: 1.6 };
    walk.glideTo(viewpointFor(slot, hung, aspect, FOV, room));
  }, [focus, room, walk]);

  return (
    <div ref={box} className="h-full w-full">
      <Canvas
        frameloop="demand"
        dpr={[1, 1.25]}
        camera={{ fov: FOV, near: 0.15, far: 60, position: [0, EYE_Y, -1.4] }}
        gl={{ antialias: true, powerPreference: "high-performance", stencil: false }}
      >
        <RoomScene style={style} pictures={pictures} room={room} />
        <WalkRig walk={walk} />
        <KeepContext />
      </Canvas>
    </div>
  );
}
