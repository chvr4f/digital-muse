import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ROOM } from "@/lib/room";
import { damp } from "@/lib/world";

/**
 * Where a walk runs, along the room's centre line. By default it starts just
 * inside the door and ends a few steps from the back wall; a museum visit
 * starts outside, in front of the door, and leaves through the door again.
 */
export type WalkPath = {
  start: number;
  end: number;
  /** Coming back, the tour stops here and hands over to the next room (see onLap). */
  door?: number;
};
const ROOM_PATH: WalkPath = { start: -1.4, end: -17.5 };
/** The guided tour's pace: the room's length (16.1 m) in 38 s. */
const TOUR_SPEED = 16.1 / 38;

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
  path: WalkPath;
  /** Bumped when the camera should jump to the targets rather than glide (arriving in another room). */
  jumps = 0;
  private direction: 1 | -1 = 1;
  /** Seconds the tour waits before setting off. */
  private hold = 0;
  private lapEnd: (() => void) | null = null;
  private requestFrame: () => void = () => {};
  private listener: ((progress: number) => void) | null = null;

  constructor(reducedMotion: boolean, view?: { progress: number; yaw: number }, path: WalkPath = ROOM_PATH) {
    this.reducedMotion = reducedMotion;
    this.path = path;
    this.touring = !reducedMotion && !view;
    if (view) {
      this.progress = clamp01(view.progress);
      this.yaw = view.yaw;
    }
  }

  /** Metres from the start of the walk to its end. */
  get length() {
    return this.path.start - this.path.end;
  }

  /** Where along the walk (0..1) a point of the room's centre line is. */
  progressAt(z: number) {
    return clamp01((this.path.start - z) / this.length);
  }

  /** The camera's z for a progress. */
  zAt(progress: number) {
    return this.path.start - progress * this.length;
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

  startTour() {
    this.touring = true;
    this.invalidate();
  }

  /**
   * With a door on the path: when the tour has been to the back and returned to
   * the door, it calls this instead of turning round (the museum moves on).
   */
  onLap(listener: () => void) {
    this.lapEnd = listener;
    return () => {
      if (this.lapEnd === listener) this.lapEnd = null;
    };
  }

  /** Arrive somewhere new (on another path, if given): the camera jumps there, and a running tour waits a moment before walking on. */
  arrive(progress: number, yaw = 0, holdSeconds = 0, path?: WalkPath) {
    if (path) this.path = path;
    this.progress = clamp01(progress);
    this.yaw = yaw;
    this.direction = 1;
    this.hold = holdSeconds;
    this.jumps++;
    this.invalidate();
  }

  /** Step forward (positive) or back along where the camera looks. */
  step(metres: number) {
    this.touring = false;
    // the camera looks along (-sin yaw, -cos yaw); only the part along the room moves it
    this.progress = clamp01(this.progress + (Math.cos(this.yaw) * metres) / this.length);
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
    if (this.hold > 0) {
      this.hold -= dt;
      return;
    }
    this.progress += (this.direction * dt * TOUR_SPEED) / this.length;
    const door = this.path.door === undefined ? null : this.progressAt(this.path.door);
    if (this.progress >= 1) {
      this.progress = 1;
      this.direction = -1;
    } else if (this.direction < 0 && door !== null && this.lapEnd && this.progress <= door) {
      this.progress = door;
      // wait here until the next arrival
      this.hold = Infinity;
      this.lapEnd();
      return;
    } else if (this.progress <= 0) {
      this.progress = 0;
      this.direction = 1;
    }
    // glance at the walls inside; outside the door, keep looking at it
    const z = this.zAt(this.progress);
    const glance = this.path.start > 0 ? Math.min(1, Math.max(0, (0.5 - z) / 3.5)) : 1;
    this.yaw = (this.direction > 0 ? 0 : Math.PI) + Math.sin(elapsed * 0.3) * 0.95 * glance;
  }
}

/** The camera: eye height, on the room's centre line, easing towards the walk's targets. */
export function WalkRig({ walk }: { walk: Walk }) {
  const invalidate = useThree((s) => s.invalidate);
  // the camera's eased position, kept between frames
  const eased = useRef({ progress: walk.progress, yaw: walk.yaw, jumps: walk.jumps, reported: -1, lastReport: 0 });

  useEffect(() => walk.attach(invalidate), [walk, invalidate]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const state = eased.current;
    walk.tour(dt, clock.elapsedTime);

    if (state.jumps !== walk.jumps) {
      state.jumps = walk.jumps;
      state.progress = walk.progress;
      state.yaw = walk.yaw;
    }
    const speed = walk.reducedMotion ? 30 : walk.touring ? 2.2 : 5;
    state.progress = damp(state.progress, walk.progress, speed, dt);
    state.yaw = damp(state.yaw, walk.yaw, walk.reducedMotion ? 30 : 4, dt);

    camera.position.set(0, ROOM.eyeY, walk.zAt(state.progress));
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
