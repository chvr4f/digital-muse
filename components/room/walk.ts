import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ROOM } from "@/lib/room";
import { damp } from "@/lib/world";

/** Where the walk starts (just inside the door) and ends (a few steps from the back wall). */
const Z_START = -1.4;
const Z_END = -17.5;
/** Seconds for the guided tour to cross the room. */
const TOUR_SECONDS = 38;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Shared between the DOM controls and the camera inside the canvas. The DOM
 * sets targets; the camera eases towards them and asks for frames only while
 * something still moves.
 */
export class Walk {
  /** Target position along the room, 0 (door) … 1 (back). */
  progress = 0;
  /** Target heading in radians; 0 looks down the room. */
  yaw = 0;
  /** The guided tour is driving. */
  touring: boolean;
  readonly reducedMotion: boolean;
  private direction: 1 | -1 = 1;
  private requestFrame: () => void = () => {};
  private listener: ((progress: number) => void) | null = null;

  constructor(reducedMotion: boolean, view?: { progress: number; yaw: number }) {
    this.reducedMotion = reducedMotion;
    this.touring = !reducedMotion && !view;
    if (view) {
      this.progress = clamp01(view.progress);
      this.yaw = view.yaw;
    }
  }

  /** The canvas hands over its frame request. */
  attach(requestFrame: () => void) {
    this.requestFrame = requestFrame;
    requestFrame();
  }

  invalidate() {
    this.requestFrame();
  }

  /** Follow the camera's position (a few times a second). */
  listen(listener: (progress: number) => void) {
    this.listener = listener;
    return () => {
      if (this.listener === listener) this.listener = null;
    };
  }

  report(progress: number) {
    this.listener?.(progress);
  }

  get listening() {
    return this.listener !== null;
  }

  stopTour() {
    this.touring = false;
  }

  toggleTour() {
    this.touring = !this.touring;
    this.invalidate();
    return this.touring;
  }

  /** Step forward (positive) or back along where the camera looks. */
  step(metres: number) {
    this.touring = false;
    // the camera looks along (-sin yaw, -cos yaw); only the part along the room moves it
    this.progress = clamp01(this.progress + (Math.cos(this.yaw) * metres) / (Z_START - Z_END));
    this.invalidate();
  }

  turn(radians: number) {
    this.touring = false;
    this.yaw += radians;
    this.invalidate();
  }

  moveTo(progress: number) {
    this.touring = false;
    this.progress = clamp01(progress);
    this.invalidate();
  }

  /** One frame of the guided tour: walk to the back, turn round, walk out, glancing at the walls. */
  tour(dt: number, elapsed: number) {
    if (!this.touring) return;
    this.progress += (this.direction * dt) / TOUR_SECONDS;
    if (this.progress >= 1) {
      this.progress = 1;
      this.direction = -1;
    } else if (this.progress <= 0) {
      this.progress = 0;
      this.direction = 1;
    }
    this.yaw = (this.direction > 0 ? 0 : Math.PI) + Math.sin(elapsed * 0.3) * 0.95;
  }
}

/** The camera: eye height, on the room's centre line, easing towards the walk's targets. */
export function WalkRig({ walk }: { walk: Walk }) {
  const invalidate = useThree((s) => s.invalidate);
  // the camera's eased position, kept between frames
  const eased = useRef({ progress: walk.progress, yaw: walk.yaw, reported: -1, lastReport: 0 });

  useEffect(() => walk.attach(invalidate), [walk, invalidate]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const state = eased.current;
    walk.tour(dt, clock.elapsedTime);

    const speed = walk.reducedMotion ? 30 : walk.touring ? 2.2 : 5;
    state.progress = damp(state.progress, walk.progress, speed, dt);
    state.yaw = damp(state.yaw, walk.yaw, walk.reducedMotion ? 30 : 4, dt);

    camera.position.set(0, ROOM.eyeY, Z_START + (Z_END - Z_START) * state.progress);
    camera.rotation.set(0.04, state.yaw, 0, "YXZ");

    const now = clock.elapsedTime;
    if (walk.listening && now - state.lastReport > 0.12 && Math.abs(state.reported - state.progress) > 0.002) {
      state.lastReport = now;
      state.reported = state.progress;
      walk.report(state.progress);
    }

    const settled = Math.abs(state.progress - walk.progress) < 1e-4 && Math.abs(state.yaw - walk.yaw) < 1e-4;
    if (walk.touring || !settled) invalidate();
  });

  return null;
}
