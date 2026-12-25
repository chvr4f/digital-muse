"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { EYE_Y, roomShape, type RoomSize, type RoomStyle } from "@/lib/room";
import KeepContext from "./KeepContext";
import RoomScene, { type RoomPictureData } from "./RoomScene";
import { Walk, WalkRig, insidePath } from "./walk";

/** Tells the page the room has been built (its textures are painted during the first render). */
export function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => onReady());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

/**
 * A walkable 3D room: a guided tour that drifts through it until the visitor
 * takes over (drag to look, scroll or arrow keys to walk, or the slider).
 * Renders only while something moves.
 */
export default function RoomCanvas({
  style,
  size,
  pictures,
  label = "Your exhibition room in 3D",
  controls = true,
  view,
}: {
  style: RoomStyle;
  /** A new size needs a new canvas: give it a key. */
  size: RoomSize;
  pictures: RoomPictureData[];
  label?: string;
  controls?: boolean;
  /** Start still, at this spot and heading, instead of on the guided tour. */
  view?: { progress: number; yaw: number };
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const [walk] = useState(() => new Walk(reducedMotion, view, insidePath(roomShape(size))));
  const [touring, setTouring] = useState(walk.touring);
  const [progress, setProgress] = useState(walk.progress);
  const [ready, setReady] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);

  useEffect(() => walk.listen(setProgress), [walk]);

  // scrolling walks the length of the room (a non-passive listener, so the page doesn't scroll too)
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      walk.moveTo(walk.progress + e.deltaY * 0.0007);
      setTouring(false);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [walk]);

  const takeOver = () => {
    walk.stopTour();
    setTouring(false);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    takeOver();
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    walk.turn((e.clientX - drag.current.x) * 0.0045);
    drag.current.x = e.clientX;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const key = e.key.toLowerCase();
    if (key === "arrowup" || key === "w") walk.step(0.9);
    else if (key === "arrowdown" || key === "s") walk.step(-0.9);
    else if (key === "arrowleft" || key === "a") walk.turn(0.22);
    else if (key === "arrowright" || key === "d") walk.turn(-0.22);
    else return;
    e.preventDefault();
    setTouring(false);
  };

  const toggleTour = () => {
    setTouring(walk.toggleTour());
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink">
      <div
        ref={surface}
        role="application"
        aria-label={`${label}. Drag to look around; use the arrow keys or scroll to walk.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute inset-0 cursor-grab touch-none outline-none focus-visible:ring-1 focus-visible:ring-gilt/60 active:cursor-grabbing"
      >
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ fov: 62, near: 0.15, far: 60, position: [0, EYE_Y, -1.4] }}
          gl={{ antialias: true, powerPreference: "high-performance", stencil: false }}
        >
          <RoomScene style={style} pictures={pictures} room={roomShape(size)} />
          <WalkRig walk={walk} />
          <KeepContext />
          <Ready onReady={() => setReady(true)} />
        </Canvas>
      </div>

      {/* while the textures are painted and the first frame drawn */}
      <div
        aria-hidden={ready}
        className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-5 bg-ink transition-opacity duration-700 ${
          ready ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="h-px w-24 overflow-hidden bg-bone/10">
          <div className="h-full w-1/2 bg-gilt motion-safe:animate-pulse" />
        </div>
        <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">Lighting the room…</p>
      </div>

      {controls && (
        <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
          <div className="flex w-full max-w-xl items-center gap-3 rounded-full border border-bone/15 bg-ink/70 px-4 py-3 backdrop-blur-md sm:gap-4 sm:px-5">
            <button
              type="button"
              onClick={toggleTour}
              className="shrink-0 text-[0.625rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone"
            >
              {touring ? "Pause tour" : "Guided tour"}
            </button>
            <label className="flex flex-1 items-center gap-3">
              <span className="sr-only">Where you stand in the room</span>
              <span aria-hidden className="hidden text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 sm:inline">
                Door
              </span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => {
                  walk.moveTo(Number(e.target.value) / 1000);
                  setTouring(false);
                }}
                className="h-px flex-1 cursor-pointer appearance-none bg-bone/20 accent-gilt focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-gilt/70"
              />
              <span aria-hidden className="hidden text-[0.625rem] uppercase tracking-[0.3em] text-bone/45 sm:inline">
                Back
              </span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
