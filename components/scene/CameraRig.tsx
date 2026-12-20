"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { world, clamp01, damp, smoothstep } from "@/lib/world";

/**
 * Dolly path through the museum. Scroll progress (smoothed) maps to
 * arc-length position on the curve; a parallel curve provides the gaze
 * target so the camera drifts and turns like a steadicam operator.
 */
const PATH_POINTS = [
  new THREE.Vector3(0, 3.2, 11),
  new THREE.Vector3(0, 2.6, 2),
  new THREE.Vector3(1.8, 2.4, -6),
  new THREE.Vector3(2.6, 2.5, -14),
  new THREE.Vector3(0, 2.3, -30),
  new THREE.Vector3(0, 2.2, -40),
  new THREE.Vector3(0, 2.3, -50),
  new THREE.Vector3(2.4, 2.2, -61),
  new THREE.Vector3(0.5, 2.4, -72),
  new THREE.Vector3(0, 2.7, -84),
  new THREE.Vector3(0, 2.4, -103),
  new THREE.Vector3(0, 2.3, -120),
  new THREE.Vector3(0, 2.7, -130),
];

const LOOK_POINTS = [
  new THREE.Vector3(-1.2, 2.7, 0),
  new THREE.Vector3(-2.6, 2.9, -10),
  new THREE.Vector3(-4.8, 3.3, -13.2),
  new THREE.Vector3(0.4, 2.4, -28),
  new THREE.Vector3(0, 2.2, -39),
  new THREE.Vector3(0, 2.3, -48),
  new THREE.Vector3(2.0, 2.4, -58),
  new THREE.Vector3(6.5, 2.3, -64),
  new THREE.Vector3(0, 2.6, -80),
  new THREE.Vector3(0, 3.1, -88),
  new THREE.Vector3(-2, 2.5, -110),
  new THREE.Vector3(0, 3.0, -132),
  new THREE.Vector3(0, 4.2, -138),
];

/** How quickly the camera catches up with the scroll position (higher = tighter). */
const SCROLL_DAMPING = 4;
const INTRO_SECONDS = 3.2;
/** How far a full touch swipe turns the camera along the wall (radians). */
const PAN_YAW = 0.45;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * The opening view keeps the statue clear of the headline. The camera stands in
 * front of it instead of on the room's centre line: on wide screens it turns so the
 * statue is right of the middle and the text has the dark wall on the left; on
 * upright ones it tips down, so the statue stands above the text. It eases onto
 * the path as the walk begins.
 */
const STATUE = { x: -5.5, z: -13 };
const HERO = { y: 3.2, wideZ: 11, uprightZ: 6 };
/** Where the statue stands on screen: across it when wide, down it when upright (0..1). */
const STATUE_AT = { wide: 0.71, upright: 0.23 };
/** On wide screens, look up a touch: the skylight stays below the header. */
const HERO_TILT = 0.05;
/** Share of the walk over which the opening view hands over to the path. */
const HERO_END = 0.12;
/** Opened further in than this, the page skips the entrance and starts in that room. */
const INTRO_WITHIN = 0.02;

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export default function CameraRig() {
  const path = useMemo(() => new THREE.CatmullRomCurve3(PATH_POINTS, false, "centripetal", 0.5), []);
  const lookPath = useMemo(() => new THREE.CatmullRomCurve3(LOOK_POINTS, false, "centripetal", 0.5), []);

  const smoothed = useRef(0);
  const mouse = useRef({ x: 0, y: 0 });
  const pan = useRef(0);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const introFrom = useMemo(() => new THREE.Vector3(0, 6.5, 15.5), []);
  const introLook = useMemo(() => new THREE.Vector3(-1.8, 4.2, -7), []);
  const heroPos = useMemo(() => new THREE.Vector3(), []);
  const heroLook = useMemo(() => new THREE.Vector3(), []);
  const playIntro = useRef<boolean | null>(null);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const cam = state.camera;
    // reduced motion: no flight, sway, or parallax — the camera cuts from room to room
    const still = world.reducedMotion;

    // ——— scroll → arc-length position, critically damped ———
    if (world.cut) {
      smoothed.current = world.progress;
      world.cut = false;
    }
    smoothed.current = still
      ? world.restProgress
      : damp(smoothed.current, world.progress, SCROLL_DAMPING, dt);
    const t = clamp01(smoothed.current);
    path.getPointAt(t, pos);
    lookPath.getPointAt(t, look);

    // ——— the opening view, framed for the screen ———
    const hero = 1 - smoothstep(0, HERO_END, t);
    if (hero > 0) {
      const { width, height } = state.size;
      const halfTan = Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360);
      if (width >= 768 && width / height >= 1.2) {
        const reach = HERO.wideZ - STATUE.z;
        heroPos.set(STATUE.x, HERO.y, HERO.wideZ);
        heroLook.set(
          STATUE.x - reach * (2 * STATUE_AT.wide - 1) * halfTan * (width / height),
          HERO.y + reach * HERO_TILT,
          STATUE.z,
        );
      } else {
        const reach = HERO.uprightZ - STATUE.z;
        heroPos.set(STATUE.x, HERO.y, HERO.uprightZ);
        heroLook.set(STATUE.x, HERO.y - reach * (1 - 2 * STATUE_AT.upright) * halfTan, STATUE.z);
      }
      pos.lerp(heroPos, hero);
      look.lerp(heroLook, hero);
    }

    // ——— cinematic entrance: crane down from above once the veil lifts (only at the front door) ———
    let introRunning = false;
    if (world.revealedAt > 0 && playIntro.current === null) playIntro.current = t < INTRO_WITHIN;
    if (still) {
      // straight into the lobby
    } else if (playIntro.current) {
      const elapsed = (performance.now() - world.revealedAt) / 1000;
      introRunning = elapsed < INTRO_SECONDS;
      const e = easeInOutCubic(clamp01(elapsed / INTRO_SECONDS));
      pos.lerpVectors(introFrom, pos, e);
      look.lerpVectors(introLook, look, e);
    } else if (playIntro.current === null && t < INTRO_WITHIN) {
      pos.copy(introFrom);
      look.copy(introLook);
    }

    // ——— breathing: the camera is held, not locked ———
    if (!still) {
      const bt = state.clock.elapsedTime;
      pos.y += Math.sin(bt * 0.5) * 0.045;
      pos.x += Math.sin(bt * 0.33 + 1.7) * 0.035;
    }

    cam.position.copy(pos);
    cam.lookAt(look);

    // ——— touch look-around (follows the finger; eases back when leaving the room) ———
    pan.current = still ? world.pan : damp(pan.current, world.pan, 6, dt);
    if (pan.current !== 0) cam.rotateOnWorldAxis(UP, -pan.current * PAN_YAW);

    // ——— subtle cursor parallax, applied after lookAt ———
    const mx = still ? 0 : world.mouse.x;
    const my = still ? 0 : world.mouse.y;
    mouse.current.x = still ? 0 : damp(mouse.current.x, mx, 3.2, dt);
    mouse.current.y = still ? 0 : damp(mouse.current.y, my, 3.2, dt);
    cam.rotation.y -= mouse.current.x * 0.032;
    cam.rotation.x -= mouse.current.y * 0.022;
    // the floor reflection reads the camera matrix before the main render does
    cam.updateMatrixWorld();

    // anything left to ease? (the frame driver drops to its idle rate when not)
    world.cameraMoving =
      introRunning ||
      (!still && Math.abs(world.progress - smoothed.current) > 1e-4) ||
      Math.abs(mx - mouse.current.x) > 2e-3 ||
      Math.abs(my - mouse.current.y) > 2e-3 ||
      Math.abs(world.pan - pan.current) > 1e-3;
  }, -2); // before everything else, so this frame's camera is used everywhere

  return null;
}
