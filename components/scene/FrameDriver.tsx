"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { useThree } from "@react-three/fiber";
import { world, tickerTime } from "@/lib/world";

/** Frame rate while anything moves, and while only the ambient motion runs. */
const ACTIVE_FPS = 60;
const IDLE_FPS = 30;
/** Stay at the full frame rate this long after the last scroll / pointer input. */
const INPUT_HOLD_MS = 1200;
/** Adaptive resolution: how far one step lowers the pixel ratio, and the floor. */
const DPR_STEP = 0.25;
const MIN_DPR = { desktop: 1, mobile: 0.75 };
/** Moving frames per measurement window, and how many slow windows in a row trigger a step. */
const WINDOW_FRAMES = 45;
const SLOW_WINDOWS = 2;

/**
 * Owns the render loop — the Canvas runs with frameloop="never".
 *
 * Frames render from GSAP's ticker right after Lenis has advanced the scroll,
 * so the camera always uses this frame's scroll position. Output is capped at
 * 60 fps (a 120 Hz display would otherwise render twice as many frames), drops
 * to 30 fps while only the ambient motion runs, and stops entirely while the
 * artwork viewer covers the canvas. If moving frames still arrive late, the
 * render resolution steps down (never back up, so it can't oscillate).
 */
export default function FrameDriver() {
  const advance = useThree((s) => s.advance);
  const setDpr = useThree((s) => s.setDpr);
  const get = useThree((s) => s.get);

  useEffect(() => {
    const minDpr = world.isMobile ? MIN_DPR.mobile : MIN_DPR.desktop;
    let refresh = 1 / 60; // shortest gap between ticks seen ≈ the display's refresh interval
    let lastTick = -1;
    let lastRender = -1;
    let lastWasActive = false;
    let clock = 0; // scene time handed to R3F; clamped so it never jumps after a pause

    const gaps: number[] = [];
    let slowWindows = 0;
    let cooldownUntil = 0;

    const tick = (_time: number, _delta: number, _frame: number, rafTime?: unknown) => {
      const time = tickerTime(rafTime) / 1000; // display-synced, so steps stay even
      if (lastTick >= 0) {
        const gap = time - lastTick;
        if (gap > 0.002 && gap < refresh) refresh = gap;
      }
      lastTick = time;

      if (world.paused) {
        lastRender = -1;
        lastWasActive = false;
        return;
      }

      const active = world.cameraMoving || performance.now() - world.lastInput < INPUT_HOLD_MS;
      // render every n-th display refresh; decide half a refresh early so rAF jitter can't skip one
      const ticks = Math.max(1, Math.round(1 / (active ? ACTIVE_FPS : IDLE_FPS) / refresh));
      if (lastRender >= 0 && time - lastRender < (ticks - 0.5) * refresh) return;

      const gap = lastRender >= 0 ? time - lastRender : 0;
      lastRender = time;
      clock += Math.min(gap, 0.1);
      advance(clock);

      // ——— adaptive resolution: do moving frames arrive when they should? ———
      // (only after the reveal: loading and first shader compiles aren't the GPU's pace)
      if (active && lastWasActive && world.revealedAt > 0 && gap > 0 && gap < 0.25) {
        gaps.push(gap);
        if (gaps.length >= WINDOW_FRAMES) {
          // trimmed mean: one-off stalls (shader compiles, GC) aren't a slow GPU
          gaps.sort((a, b) => a - b);
          const kept = gaps.slice(0, Math.floor(gaps.length * 0.9));
          const mean = kept.reduce((sum, g) => sum + g, 0) / kept.length;
          gaps.length = 0;
          // never expect better than the frame cap, even if `refresh` reads low
          const expected = Math.max(ticks * refresh, 1 / ACTIVE_FPS);
          slowWindows = mean > expected * 1.18 ? slowWindows + 1 : 0;

          const dpr = get().viewport.dpr;
          if (slowWindows >= SLOW_WINDOWS && dpr > minDpr && time > cooldownUntil) {
            setDpr(Math.max(minDpr, Math.round((dpr - DPR_STEP) * 100) / 100));
            slowWindows = 0;
            cooldownUntil = time + 2;
          }
        }
      }
      lastWasActive = active;
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, [advance, setDpr, get]);

  return null;
}
