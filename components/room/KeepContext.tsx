"use client";

import { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";

/** How long the browser gets to hand the graphics back, counted while the page is on screen. */
const PATIENCE_MS = 6000;

/**
 * Browsers take the graphics away now and then (a phone waking up, a driver restarting).
 * Usually they give them back, and the room is drawn again. If they don't, it breaks here,
 * for the CrashGuard around the canvas to show the page instead of a black rectangle.
 */
export default function KeepContext() {
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let timer = 0;
    let lost = false;
    const wait = () => {
      window.clearTimeout(timer);
      if (lost && document.visibilityState === "visible") timer = window.setTimeout(() => setGone(true), PATIENCE_MS);
    };
    const onLost = () => {
      lost = true;
      wait();
    };
    const onBack = () => {
      lost = false;
      window.clearTimeout(timer);
      invalidate();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onBack);
    document.addEventListener("visibilitychange", wait);
    return () => {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onBack);
      document.removeEventListener("visibilitychange", wait);
    };
  }, [canvas, invalidate]);

  if (gone) throw new Error("The browser took the graphics away and did not give them back");
  return null;
}
