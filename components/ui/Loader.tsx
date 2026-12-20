"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useProgress } from "@react-three/drei";
import { world } from "@/lib/world";
import { loadingCount, visitedSections } from "@/lib/sectionAssets";

/** The doors open after this long even if something never arrives. */
const MAX_MS = 20000;

/**
 * The museum loads behind the words, never in front of them: a lit, empty hall
 * stands in for the 3D while the first rooms' models and pictures arrive, with a
 * hairline along the foot of the screen for the real download progress. Then it
 * dissolves and the camera cranes down into the lobby (CameraRig watches
 * `world.revealedAt`). Later rooms load as the visitor walks.
 */
export default function Loader() {
  const [gone, setGone] = useState(false);
  const meter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const start = performance.now();
    let shown = 0;
    let raf = 0;
    const tick = () => {
      // ready: the scene is up, knows where the visitor is, and every room in reach has its models and pictures
      const ready = world.sceneStarted && visitedSections() !== 0 && loadingCount() === 0;
      const { loaded, total } = useProgress.getState();
      // the share of requested files that have arrived, held short of full until ready
      const target = total > 0 ? Math.min(loaded / total, 0.95) : 0;
      shown = Math.max(shown, shown + (target - shown) * 0.15);
      if (meter.current) meter.current.style.transform = `scaleX(${ready ? 1 : shown})`;

      if (ready || performance.now() - start > MAX_MS) {
        world.revealedAt = performance.now();
        setGone(true);
      } else {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <p role="status" className="sr-only">
        {gone ? "" : "The 3D museum is loading. You can read on meanwhile."}
      </p>
      <AnimatePresence>
        {!gone && (
          <motion.div
            aria-hidden
            className="skylight pointer-events-none fixed inset-0 z-10"
            exit={{ opacity: 0, transition: { duration: 1.4, ease: [0.65, 0, 0.35, 1] } }}
          >
            <div className="absolute inset-x-0 bottom-0 h-0.5 bg-bone/10">
              <div ref={meter} className="h-full origin-left scale-x-0 bg-linear-to-r from-gilt-deep to-gilt" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
