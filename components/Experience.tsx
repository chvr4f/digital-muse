"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { world, tickerTime } from "@/lib/world";
import { nearestSection, registerScroller, sectionIndex } from "@/lib/sections";
import { noteSectionVisited, resetVisitedSections } from "@/lib/sectionAssets";
import { useWebgl } from "@/lib/useWebgl";
import Nav from "./ui/Nav";
import Overlay from "./ui/Overlay";
import Loader from "./ui/Loader";
import ArtworkModal from "./ui/ArtworkModal";
import CrashGuard from "./ui/CrashGuard";
import Fallback from "./ui/Fallback";
import SectionDots from "./ui/SectionDots";

gsap.registerPlugin(ScrollTrigger);

const CanvasScene = dynamic(() => import("./CanvasScene"), { ssr: false });

/** The room where a sideways swipe looks along the wall, and how far a full-width swipe turns. */
const PAN_SECTION = sectionIndex("work");
const PAN_PER_WIDTH = 1.6;

/** A link to the next room walks there; one further away cuts, behind a short dip to dark. */
const NEXT_ROOM = 1.3;
const WALK_SECONDS = 0.9;
const DIP_MS = 420;
/** When, in the dip, it is fully dark and the page moves. */
const DIP_DARK = 0.38;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function Experience() {
  // decides 3D or the plain page; null until the browser has been asked
  const canDraw = useWebgl();
  /** The scene broke: the plain page takes over, words and all. */
  const [broke, setBroke] = useState(false);
  const webgl = broke ? false : canDraw;
  const [artworkId, setArtworkId] = useState<number | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const dipRef = useRef<HTMLDivElement>(null);

  // a fresh scene each time
  useEffect(() => {
    // where the walk starts comes from the page's scroll (restored on Back)
    world.progress = 0;
    world.revealedAt = 0;
    world.sceneStarted = false;
    resetVisitedSections();
    world.paused = false;
    world.cameraMoving = true;
    world.restProgress = 0;
    world.pan = 0;
    world.isMobile =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

    // reduced motion: native scrolling, and the camera cuts between rooms (CameraRig)
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      world.reducedMotion = motion.matches;
      if (lenisRef.current) lenisRef.current.options.smoothWheel = !motion.matches;
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);

    return () => motion.removeEventListener("change", syncMotion);
  }, []);

  // smooth scrolling: Lenis drives both ScrollTrigger and the camera dolly.
  // `lerp` keeps the wheel responsive — the camera adds its own easing on top,
  // so a long fixed-duration glide here made every scroll feel sluggish.
  useEffect(() => {
    if (!webgl) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: !world.reducedMotion });
    lenisRef.current = lenis;

    const syncProgress = (l: Lenis) => {
      world.progress = l.limit > 0 ? l.scroll / l.limit : 0;
      const near = nearestSection(l.scroll);
      world.restProgress = near && l.limit > 0 ? near.y / l.limit : world.progress;
      // rooms load their models and pictures one section ahead of the visitor
      noteSectionVisited(near?.index ?? 0);
      // the look-around belongs to The Work; leaving the room turns the camera back
      if (near?.index !== PAN_SECTION) world.pan = 0;
    };
    lenis.on("scroll", (l: Lenis) => {
      syncProgress(l);
      world.lastInput = performance.now();
      ScrollTrigger.update();
    });
    // the page may already be scrolled (a /#section link, scroll restoration)
    syncProgress(lenis);
    world.cut = true;

    const cutTo = (y: number) => {
      lenis.scrollTo(y, { immediate: true, force: true });
      world.cut = true;
      world.lastInput = performance.now();
    };
    let dipTimer = 0;
    registerScroller((y, immediate) => {
      window.clearTimeout(dipTimer);
      if (immediate || world.reducedMotion) return cutTo(y);
      if (Math.abs(y - lenis.scroll) / window.innerHeight <= NEXT_ROOM) {
        return lenis.scrollTo(y, { duration: WALK_SECONDS, easing: easeInOutCubic });
      }
      dipRef.current?.animate(
        [{ opacity: 0 }, { opacity: 1, offset: DIP_DARK - 0.05 }, { opacity: 1, offset: DIP_DARK + 0.1 }, { opacity: 0 }],
        { duration: DIP_MS, easing: "ease-in-out" },
      );
      dipTimer = window.setTimeout(() => cutTo(y), DIP_MS * DIP_DARK);
    });
    // feed Lenis the display-synced rAF timestamp rather than GSAP's Date.now() clock
    const raf = (_time: number, _delta: number, _frame: number, rafTime?: unknown) =>
      lenis.raf(tickerTime(rafTime));
    // prioritized: the 3D frame (FrameDriver) renders after the scroll advances
    gsap.ticker.add(raf, false, true);
    gsap.ticker.lagSmoothing(0);

    return () => {
      window.clearTimeout(dipTimer);
      registerScroller(null);
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [webgl]);

  // pointer → world space (the scene, particles, and sculpture all listen)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      // a finger only "hovers" while it drags — touch gets the swipe below instead
      if (e.pointerType === "touch") return;
      world.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      world.lastInput = performance.now();
    };
    const onResize = () => (world.lastInput = performance.now());

    // touch: in The Work, a sideways swipe looks along the wall (vertical swipes still scroll)
    let swipe: { x: number; y: number; pan: number; axis: "x" | "y" | null } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const inRoom = nearestSection(window.scrollY)?.index === PAN_SECTION;
      swipe = e.touches.length === 1 && inRoom ? { x: t.clientX, y: t.clientY, pan: world.pan, axis: null } : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!swipe) return;
      const t = e.touches[0];
      const dx = t.clientX - swipe.x;
      const dy = t.clientY - swipe.y;
      if (!swipe.axis) {
        if (Math.hypot(dx, dy) < 10) return;
        swipe.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (swipe.axis !== "x") return;
      world.pan = Math.max(-1, Math.min(1, swipe.pan - (dx / window.innerWidth) * PAN_PER_WIDTH));
      world.lastInput = performance.now();
    };
    const onTouchEnd = () => (swipe = null);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, []);

  // paintings in the 3D layer open the DOM viewing room through this hook
  useEffect(() => {
    world.openArtwork = (id: number) => setArtworkId(id);
    return () => {
      world.openArtwork = null;
    };
  }, []);

  const closeArtwork = useCallback(() => setArtworkId(null), []);

  // freeze the walk — and stop rendering the hidden scene — while a piece is viewed
  useEffect(() => {
    world.paused = artworkId !== null;
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (artworkId !== null) lenis.stop();
    else lenis.start();
  }, [artworkId]);

  // until the probe has run (and in the server's HTML), the words stand alone on a lit, empty hall
  return (
    <div className="landing">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
        className="btn-primary btn-compact sr-only z-50 focus:not-sr-only focus:!fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        {webgl === false ? <Fallback /> : <Overlay />}
      </main>
      {webgl === false ? null : (
        <>
          {webgl ? (
            <CrashGuard onCrash={() => setBroke(true)}>
              <CanvasScene />
            </CrashGuard>
          ) : null}
          <div ref={dipRef} aria-hidden className="pointer-events-none fixed inset-0 z-10 bg-ink opacity-0" />
          <SectionDots />
          <ArtworkModal artworkId={artworkId} onClose={closeArtwork} />
          <Loader />
        </>
      )}
    </div>
  );
}
