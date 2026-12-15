"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useProgress } from "@react-three/drei";
import { world } from "@/lib/world";
import { loadingCount, visitedSections } from "@/lib/sectionAssets";

/** The meter never fills faster than this (a held breath), so a quick load still feels deliberate… */
const MIN_MS = 2200;
/** …and the doors open after this long even if something never arrives. */
const MAX_MS = 20000;

/**
 * Cinematic entry: the doors stay closed while the first rooms' models and
 * pictures load — the hairline gold meter follows the real download progress —
 * then the whole veil lifts and the camera cranes down into the lobby
 * (CameraRig watches `world.revealedAt`). Later rooms load as the visitor walks.
 */
export default function Loader() {
  const [pct, setPct] = useState(0);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let shown = 0;
    let raf = 0;
    const tick = () => {
      const elapsed = performance.now() - start;
      // ready: the scene is up, knows where the visitor is, and every room in reach has its models and pictures
      const ready = world.sceneStarted && visitedSections() !== 0 && loadingCount() === 0;
      const { loaded, total } = useProgress.getState();
      // the share of requested files that have arrived, held short of full until ready
      const target = ready ? 1 : total > 0 ? Math.min(loaded / total, 0.95) : 0;
      // the old timed fill, eased so it lingers near the end, is the fastest the meter may go
      const pace = 1 - Math.pow(1 - Math.min(elapsed / MIN_MS, 1), 2.4);
      shown = Math.max(shown, Math.min(pace, shown + (target - shown) * 0.15));
      if (ready && shown > 0.99 && pace === 1) shown = 1;
      setPct(Math.round(shown * 100));

      if (shown === 1 || elapsed > MAX_MS) {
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
    <AnimatePresence>
      {!gone && (
        <motion.div
          className="fixed inset-0 z-60 flex flex-col items-center justify-center"
          style={{ background: "#09090b" }}
          exit={{ opacity: 0, transition: { duration: 1.4, ease: [0.65, 0, 0.35, 1] } }}
        >
          <motion.p
            initial={{ opacity: 0, letterSpacing: "0.6em" }}
            animate={{ opacity: 1, letterSpacing: "0.42em" }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-4xl text-bone md:text-5xl"
            style={{ marginRight: "-0.42em" }}
          >
            MUSE
          </motion.p>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5, duration: 1 }}
            className="mt-4 text-[0.625rem] uppercase tracking-[0.5em] text-bone/40"
            style={{ marginRight: "-0.5em" }}
          >
            Preparing the galleries
          </motion.p>

          <div className="mt-12 h-px w-48 overflow-hidden bg-bone/10">
            <div
              className="h-full bg-linear-to-r from-gilt-deep to-gilt transition-none"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-4 font-display text-sm italic text-bone/35 tabular-nums">{pct}%</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
