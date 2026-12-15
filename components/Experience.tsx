"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { world, tickerTime } from "@/lib/world";
import { registerScroller } from "@/lib/sections";
import Nav from "./ui/Nav";
import Overlay from "./ui/Overlay";
import Loader from "./ui/Loader";
import ArtworkModal from "./ui/ArtworkModal";
import Fallback from "./ui/Fallback";
import SectionDots from "./ui/SectionDots";

gsap.registerPlugin(ScrollTrigger);

const CanvasScene = dynamic(() => import("./CanvasScene"), { ssr: false });

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export default function Experience() {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [artworkId, setArtworkId] = useState<number | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  // capability probe — decides 3D vs. editorial fallback before anything mounts
  useEffect(() => {
    // coming back from /signup etc. must not resume the previous visit's walk
    world.progress = 0;
    world.revealedAt = 0;
    world.paused = false;
    world.cameraMoving = true;
    world.isMobile =
      window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
    setWebgl(webglAvailable());
  }, []);

  // smooth scrolling: Lenis drives both ScrollTrigger and the camera dolly.
  // `lerp` keeps the wheel responsive — the camera adds its own easing on top,
  // so a long fixed-duration glide here made every scroll feel sluggish.
  useEffect(() => {
    if (!webgl) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenisRef.current = lenis;

    lenis.on("scroll", (l: Lenis) => {
      world.progress = l.limit > 0 ? l.scroll / l.limit : 0;
      world.lastInput = performance.now();
      ScrollTrigger.update();
    });
    // the page may already be scrolled (a /#section link, scroll restoration)
    world.progress = lenis.limit > 0 ? lenis.scroll / lenis.limit : 0;

    // section links fly the camera there: longer walks take a little longer
    registerScroller((y, immediate) => {
      if (immediate) return lenis.scrollTo(y, { immediate: true });
      const rooms = Math.abs(y - lenis.scroll) / window.innerHeight;
      lenis.scrollTo(y, { duration: Math.min(1 + rooms * 0.25, 2.6), easing: easeInOutCubic });
    });
    // feed Lenis the display-synced rAF timestamp rather than GSAP's Date.now() clock
    const raf = (_time: number, _delta: number, _frame: number, rafTime?: unknown) =>
      lenis.raf(tickerTime(rafTime));
    // prioritized: the 3D frame (FrameDriver) renders after the scroll advances
    gsap.ticker.add(raf, false, true);
    gsap.ticker.lagSmoothing(0);

    return () => {
      registerScroller(null);
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [webgl]);

  // pointer → world space (the scene, particles, and sculpture all listen)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      world.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      world.lastInput = performance.now();
    };
    const onResize = () => (world.lastInput = performance.now());
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // paintings in the 3D layer open the DOM viewing room through this hook
  useEffect(() => {
    world.openArtwork = (id: number) => setArtworkId(id);
    return () => {
      world.openArtwork = null;
    };
  }, []);

  // freeze the walk — and stop rendering the hidden scene — while a piece is viewed
  useEffect(() => {
    world.paused = artworkId !== null;
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (artworkId !== null) lenis.stop();
    else lenis.start();
  }, [artworkId]);

  if (webgl === null) {
    return <div className="fixed inset-0 bg-ink" />;
  }

  if (!webgl) {
    return (
      <>
        <Nav />
        <Fallback />
      </>
    );
  }

  return (
    <>
      <CanvasScene />
      <Nav />
      <Overlay />
      <SectionDots />
      <ArtworkModal artworkId={artworkId} onClose={() => setArtworkId(null)} />
      <Loader />
    </>
  );
}
