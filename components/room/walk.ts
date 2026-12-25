import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { EYE_Y, ROOM_SHAPES, type RoomShape, type Viewpoint } from "@/lib/room";
import { damp } from "@/lib/world";

/**
 * Where scrolling walks, along the room's centre line. By default it starts just
 * inside the door and ends a few steps from the back wall; a museum visit starts
 * outside, in front of the door.
 */
export type WalkPath = { start: number; end: number };
/** Scrolling stops this far short of the back wall, where a visitor can take it in. */
const SHORT_OF_BACK = 4.5;
/** From just inside a room's door to a few steps from its back wall. */
export const insidePath = (room: RoomShape): WalkPath => ({ start: -1.4, end: Math.min(-2.6, SHORT_OF_BACK - room.depth) });
/** The same, from in front of its door. */
export const visitPath = (room: RoomShape): WalkPath => ({ ...insidePath(room), start: 8 });
const ROOM_PATH = insidePath(ROOM_SHAPES.hall);
/** The onboarding tour's pace: the room's length (16.1 m) in 38 s. */
const TOUR_SPEED = 16.1 / 38;
/** Eyes a touch above level, towards the pictures. */
const PITCH = 0.04;
/** Gliding between viewpoints: top speed (m/s) and how quickly it is reached (m/s²). */
const GLIDE_SPEED = 2.6;
const GLIDE_ACCEL = 2.4;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** The same heading a whole number of turns nearer `from`, so the camera turns the short way round. */
const nearest = (angle: number, from: number) => from + Math.atan2(Math.sin(angle - from), Math.cos(angle - from));

/**
 * Shared between the DOM controls and the camera inside the canvas. The DOM
 * sets targets; the camera eases towards them and asks for frames only while
 * something still moves.
 */
export class Walk {
  /** Target position: across the room (x), eye height (y) and along it (z). */
  x = 0;
  y = EYE_Y;
  z = 0;
  /** Target heading in radians; 0 looks down the room. */
  yaw = 0;
  pitch = PITCH;
  /** The onboarding tour is driving. */
  touring: boolean;
  readonly reducedMotion: boolean;
  path: WalkPath;
  /** Bumped when the camera should jump to the targets rather than glide (arriving in another room). */
  jumps = 0;
  /** On the way to a viewpoint: a steady glide rather than following the scroll wheel. */
  gliding = false;
  /** Looking where a viewpoint looks (at a picture, say) rather than where the visitor turned. */
  private framed = false;
  /** Where the camera is now (the rig reports it every frame). */
  readonly seen: Viewpoint = { x: 0, y: EYE_Y, z: 0, yaw: 0, pitch: PITCH };
  /** Points still to pass on the way to the viewpoint (the doorway, say). */
  private route: Viewpoint[] = [];
  private direction: 1 | -1 = 1;
  private settled: (() => void) | null = null;
  private requestFrame: () => void = () => {};
  private listener: ((progress: number) => void) | null = null;

  constructor(reducedMotion: boolean, view?: { progress: number; yaw: number }, path: WalkPath = ROOM_PATH) {
    this.reducedMotion = reducedMotion;
    this.path = path;
    this.touring = !reducedMotion && !view;
    this.progress = view?.progress ?? 0;
    this.yaw = view?.yaw ?? 0;
    Object.assign(this.seen, { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch });
  }

  /** Metres from the start of the walk to its end. */
  get length() {
    return this.path.start - this.path.end;
  }

  /** Target position along the walk, 0 (start) … 1 (end). */
  get progress() {
    return this.progressAt(this.z);
  }

  set progress(value: number) {
    this.z = this.zAt(clamp01(value));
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

  /** Called when a glide reaches its viewpoint. */
  onSettle(listener: () => void) {
    this.settled = listener;
    return () => {
      if (this.settled === listener) this.settled = null;
    };
  }

  stopTour() {
    this.touring = false;
  }

  toggleTour() {
    this.touring = !this.touring;
    this.invalidate();
    return this.touring;
  }

  /** Glide to a viewpoint, passing the given points on the way. */
  glideTo(view: Viewpoint, via: Viewpoint[] = []) {
    this.touring = false;
    this.gliding = true;
    this.framed = true;
    this.route = [...via, view];
    this.nextLeg();
    this.invalidate();
  }

  /** Be somewhere at once (another room; on its own walk, if given). */
  arrive(view: Viewpoint, path?: WalkPath) {
    if (path) this.path = path;
    this.route = [];
    this.gliding = false;
    this.framed = true;
    this.direction = 1;
    Object.assign(this, { x: view.x, y: view.y, z: view.z, yaw: view.yaw, pitch: view.pitch });
    this.jumps++;
    this.invalidate();
  }

  /** Step forward (positive) or back along where the camera looks. */
  step(metres: number) {
    this.wander();
    // the camera looks along (-sin yaw, -cos yaw); only the part along the room moves it
    this.progress = this.progress + (Math.cos(this.yaw) * metres) / this.length;
    this.invalidate();
  }

  turn(radians: number) {
    this.touring = false;
    this.framed = false;
    if (this.gliding) {
      // looking round mid-glide stops the walk where it is
      this.gliding = false;
      this.route = [];
      this.x = this.seen.x;
      this.y = this.seen.y;
      this.z = this.seen.z;
    }
    this.yaw += radians;
    this.invalidate();
  }

  moveTo(progress: number) {
    this.wander();
    this.progress = progress;
    this.invalidate();
  }

  /** The rig reports where the camera is; once near a point on the route, head for the next. */
  see(view: Viewpoint) {
    const seen = this.seen;
    seen.x = view.x;
    seen.y = view.y;
    seen.z = view.z;
    seen.yaw = view.yaw;
    seen.pitch = view.pitch;
    if (!this.gliding) return;
    const away = Math.hypot(this.x - view.x, this.z - view.z);
    if (this.route.length > 0) {
      if (away < 1) this.nextLeg();
    } else if (away < 0.05 && Math.abs(this.yaw - view.yaw) < 0.02) {
      this.gliding = false;
      this.settled?.();
    }
  }

  /** One frame of the onboarding tour: walk to the back, turn round, walk out, glancing at the walls. */
  tour(dt: number, elapsed: number) {
    if (!this.touring) return;
    const progress = this.progress + (this.direction * dt * TOUR_SPEED) / this.length;
    if (progress >= 1) this.direction = -1;
    else if (progress <= 0) this.direction = 1;
    this.progress = progress;
    this.yaw = (this.direction > 0 ? 0 : Math.PI) + Math.sin(elapsed * 0.3) * 0.95;
  }

  /** Back to walking the centre line, as scrolling, the slider and the arrow keys do. */
  private wander() {
    this.touring = false;
    this.gliding = false;
    this.route = [];
    this.x = 0;
    this.y = EYE_Y;
    this.pitch = PITCH;
    // leaving a picture the tour turned to, face down the room again; a view the visitor chose stays
    if (this.framed) this.yaw = nearest(0, this.seen.yaw);
    this.framed = false;
  }

  private nextLeg() {
    const leg = this.route.shift();
    if (!leg) return;
    this.x = leg.x;
    this.y = leg.y;
    this.z = leg.z;
    this.pitch = leg.pitch;
    this.yaw = nearest(leg.yaw, this.seen.yaw);
  }
}

/** The camera: eye height, easing towards the walk's targets. */
export function WalkRig({ walk }: { walk: Walk }) {
  const invalidate = useThree((s) => s.invalidate);
  // the camera's eased pose, kept between frames
  const eased = useRef({ ...walk.seen, speed: 0, jumps: walk.jumps, reported: -1, lastReport: 0 });

  useEffect(() => walk.attach(invalidate), [walk, invalidate]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const state = eased.current;
    walk.tour(dt, clock.elapsedTime);

    if (state.jumps !== walk.jumps) {
      state.jumps = walk.jumps;
      Object.assign(state, { x: walk.x, y: walk.y, z: walk.z, yaw: walk.yaw, pitch: walk.pitch, speed: 0 });
    }

    const dx = walk.x - state.x;
    const dz = walk.z - state.z;
    const away = Math.hypot(dx, dz);
    if (walk.gliding && !walk.reducedMotion && away > 1e-4) {
      // ease in, cruise, ease out: a walk, not a lunge
      state.speed = Math.min(state.speed + GLIDE_ACCEL * dt, GLIDE_SPEED, away * 2.6);
      const step = Math.min(away, state.speed * dt);
      state.x += (dx / away) * step;
      state.z += (dz / away) * step;
    } else {
      const speed = walk.reducedMotion ? 30 : walk.touring ? 2.2 : 5;
      state.x = damp(state.x, walk.x, speed, dt);
      state.z = damp(state.z, walk.z, speed, dt);
      state.speed = 0;
    }
    const turn = walk.reducedMotion ? 30 : walk.gliding ? 2.6 : 4;
    state.y = damp(state.y, walk.y, turn, dt);
    state.yaw = damp(state.yaw, walk.yaw, turn, dt);
    state.pitch = damp(state.pitch, walk.pitch, turn, dt);
    walk.see(state);

    camera.position.set(state.x, state.y, state.z);
    camera.rotation.set(state.pitch, state.yaw, 0, "YXZ");

    const progress = walk.progressAt(state.z);
    const now = clock.elapsedTime;
    if (walk.listening && now - state.lastReport > 0.12 && Math.abs(state.reported - progress) > 0.002) {
      state.lastReport = now;
      state.reported = progress;
      walk.report(progress);
    }

    const settled =
      Math.abs(state.x - walk.x) < 1e-3 &&
      Math.abs(state.y - walk.y) < 1e-3 &&
      Math.abs(state.z - walk.z) < 1e-3 &&
      Math.abs(state.yaw - walk.yaw) < 1e-4 &&
      Math.abs(state.pitch - walk.pitch) < 1e-4;
    if (walk.touring || walk.gliding || !settled) invalidate();
  });

  return null;
}
