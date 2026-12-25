"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  PANEL,
  SECTIONS,
  SECTION_COUNT,
  nearestSection,
  registerSectionTargets,
  scrollToSection,
  sectionIndex,
  type SectionId,
} from "@/lib/sections";
import { DEMO_PATH } from "@/lib/demo";
import { CTA, sectionCopy } from "@/lib/landingCopy";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";
import Pricing from "@/components/ui/Pricing";
import SiteFooter from "@/components/ui/SiteFooter";
import WallWorks from "@/components/ui/WallWorks";

gsap.registerPlugin(ScrollTrigger);

const { reveal: REVEAL, hold: HOLD, leave: LEAVE } = PANEL;
const TURN = `${PANEL.lead * 100}%`;
/** The hero stays fully shown for this share of its range before dissolving. */
const HERO_HOLD = 0.35;

type Side = "left" | "right" | "foot" | "all" | "ring";

/**
 * One room's panel: fixed to the viewport below the header, with the wall behind
 * its words darkened on one side. All but the hero start out of sight; from then
 * on ScrollTrigger sets their opacity.
 */
function Panel({
  id,
  side,
  words = 36,
  className = "",
  children,
}: {
  id: SectionId;
  side?: Side;
  /** How much of an upright screen the words take up from the foot, in percent: the shade ends just above them. */
  words?: number;
  className?: string;
  children: ReactNode;
}) {
  const index = sectionIndex(id);
  return (
    <section
      data-panel={index}
      data-away={index > 0 ? "" : undefined}
      aria-labelledby={`${id}-heading`}
      className={`pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 isolate z-20 flex ${index > 0 ? "opacity-0" : ""} ${className}`}
    >
      {side ? <div aria-hidden data-shade data-side={side} className="wall-shade" style={{ "--words": `${words}%` } as CSSProperties} /> : null}
      {children}
    </section>
  );
}

/** The label and heading that open a panel. The heading takes focus when a link leads here. */
function PanelHeading({ id, as: Tag = "h2", className = "" }: { id: SectionId; as?: "h1" | "h2"; className?: string }) {
  const { label, title, italic } = sectionCopy(id);
  return (
    <>
      <p data-rv data-label className="mb-2.5 font-display text-[1.375rem] leading-tight text-gilt-bright md:mb-3 md:text-2xl">
        {label}
      </p>
      <Tag data-rv id={`${id}-heading`} tabIndex={-1} className={`headline text-bone outline-none ${className}`}>
        {title.map((line, i) => (
          <span key={line} className={`${title.length > 1 ? "block" : ""} ${i === italic ? "italic" : ""}`}>
            {/* the space keeps the lines apart for screen readers and search engines */}
            {line}{" "}
          </span>
        ))}
      </Tag>
    </>
  );
}

const ROOM_HEADING = "text-[clamp(2.1rem,8.4vw,3.4rem)] wide:text-[clamp(2.4rem,4.2vw,4.4rem)]";

/** A room told in words: on upright screens at the foot of the screen, on wide ones beside the room's pieces. */
function RoomPanel({ id, side, words, children }: { id: SectionId; side: "left" | "right"; words?: number; children?: ReactNode }) {
  return (
    <Panel id={id} side={side} words={words} className={`items-end wide:items-center ${side === "right" ? "wide:justify-end" : ""}`}>
      <div className="w-full max-w-2xl px-6 pb-10 md:px-[9vw] md:pb-16 wide:w-[min(46vw,44rem)] wide:max-w-none wide:px-0 wide:pb-0 wide:data-[side=left]:ml-[9vw] wide:data-[side=right]:mr-[7vw]" data-side={side}>
        <PanelHeading id={id} className={ROOM_HEADING} />
        <p data-rv className="landing-copy mt-4 max-w-[34rem] md:mt-6">
          {sectionCopy(id).body}
        </p>
        {children}
      </div>
    </Panel>
  );
}

/**
 * The editorial layer. Eight invisible spacers give the page its 800vh of
 * scroll; the visible panels are fixed to the viewport and choreographed by
 * ScrollTrigger against those spacers — rising, unblurring, dissolving as the
 * camera walks from room to room behind them.
 *
 * Panels out of view are transparent, not hidden: Tab and screen readers go
 * through the whole page in order, and the walk follows the focus.
 */
export default function Overlay() {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const spacers = gsap.utils.toArray<HTMLElement>("[data-spacer]");
      const panels = gsap.utils.toArray<HTMLElement>("[data-panel]");
      // where each panel rests: its timeline and how far along it (0..1)
      const stops: { tl: gsap.core.Timeline; at: number }[] = [];

      panels.forEach((panel) => {
        const index = Number(panel.dataset.panel);
        const spacer = spacers[index];
        const reveals = panel.querySelectorAll<HTMLElement>("[data-rv]");
        const shade = panel.querySelectorAll<HTMLElement>("[data-shade]");

        if (index === 0) {
          // hero: visible on load, holds, then dissolves upward as the walk begins
          gsap.set(panel, { opacity: 1 });
          const tl = gsap.timeline({
            scrollTrigger: { trigger: spacer, start: "top top", end: "bottom 20%", scrub: true },
          });
          tl.to(reveals, {
            y: -70,
            opacity: 0,
            filter: "blur(12px)",
            duration: 1 - HERO_HOLD,
            stagger: { amount: 0.08 },
            ease: "power2.in",
            delay: HERO_HOLD,
          })
            .to(shade, { opacity: 0, duration: 1 - HERO_HOLD, ease: "power1.in" }, HERO_HOLD)
            .set(panel, { opacity: 0 });
          stops[index] = { tl, at: 0 };
          return;
        }

        gsap.set(panel, { opacity: 0 });
        const isLast = index === SECTION_COUNT - 1;
        // start/end offsets tuned so each panel is visible while the camera
        // is inside that panel's room, with no crossfade between neighbors
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: spacer,
            start: `top ${TURN}`,
            end: isLast ? "bottom bottom" : `bottom ${TURN}`,
            scrub: true,
          },
        });
        tl.to(panel, { opacity: 1, duration: 0.06, ease: "none" }).fromTo(
          reveals,
          { y: 80, opacity: 0, filter: "blur(14px)" },
          {
            y: 0,
            opacity: 1,
            filter: "blur(0px)",
            duration: REVEAL - 0.06,
            stagger: { amount: 0.06 },
            ease: "power2.out",
          },
          "<",
        );
        tl.fromTo(shade, { opacity: 0 }, { opacity: 1, duration: REVEAL - 0.06, ease: "power1.out" }, 0);
        if (isLast) {
          // the final room has a short range: reveal over its first half, then rest at the bottom
          tl.to({}, { duration: REVEAL });
          stops[index] = { tl, at: 1 };
          return;
        }
        tl.to({}, { duration: HOLD })
          .to(reveals, {
            y: -60,
            opacity: 0,
            filter: "blur(12px)",
            duration: LEAVE - 0.04,
            stagger: { amount: 0.04 },
            ease: "power2.in",
          })
          .to(shade, { opacity: 0, duration: LEAVE, ease: "power1.in" }, REVEAL + HOLD)
          .to(panel, { opacity: 0, duration: 0.04 }, REVEAL + HOLD + LEAVE - 0.04);
        stops[index] = { tl, at: (REVEAL + HOLD / 2) / tl.duration() };
      });

      // section links and dots aim for the middle of each hold
      registerSectionTargets(() =>
        stops.map(({ tl, at }) => {
          const st = tl.scrollTrigger;
          if (!st) return NaN;
          return at === 0 ? 0 : Math.round(st.start + at * (st.end - st.start));
        }),
      );
    }, root);

    // only the current room's panel can be clicked
    const container = root.current;
    const panels = container?.querySelectorAll<HTMLElement>("[data-panel]") ?? [];
    let current = -1;
    const syncCurrent = () => {
      const index = nearestSection(window.scrollY)?.index ?? 0;
      if (index === current) return;
      current = index;
      panels.forEach((panel) => panel.toggleAttribute("data-away", Number(panel.dataset.panel) !== index));
    };
    syncCurrent();
    window.addEventListener("scroll", syncCurrent, { passive: true });
    window.addEventListener("resize", syncCurrent);

    // a panel taller than the screen (pricing on a small phone) scrolls by itself: Lenis leaves the wheel to it
    const sizes = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const panel = target.closest("[data-panel]");
        panel?.toggleAttribute("data-lenis-prevent", panel.scrollHeight > panel.clientHeight + 1);
      }
    });
    container?.querySelectorAll("[data-panel].overflow-y-auto, [data-panel].overflow-y-auto > div").forEach((el) => sizes.observe(el));

    // Tab reached a button in another room: go there, so what has focus is on screen
    const onFocusIn = (e: FocusEvent) => {
      const panel = (e.target as HTMLElement).closest<HTMLElement>("[data-panel]");
      const index = Number(panel?.dataset.panel ?? current);
      if (index !== current && SECTIONS[index]) scrollToSection(SECTIONS[index].id, { immediate: true });
    };
    container?.addEventListener("focusin", onFocusIn);

    // arriving on /#membership etc.: start the walk in that room
    const hash = window.location.hash.slice(1);
    if (sectionIndex(hash) > 0) {
      ScrollTrigger.refresh(); // trigger positions aren't measured until the first refresh
      scrollToSection(hash, { immediate: true });
    }

    return () => {
      window.removeEventListener("scroll", syncCurrent);
      window.removeEventListener("resize", syncCurrent);
      sizes.disconnect();
      container?.removeEventListener("focusin", onFocusIn);
      registerSectionTargets(null);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={root}>
      {/* ——— scroll track ——— */}
      <div aria-hidden>
        {SECTIONS.map((section) => (
          <div key={section.id} id={section.id} data-spacer className="h-screen w-px" />
        ))}
      </div>

      {/* ——— 0 · hero, at the museum doors (CameraRig keeps the statue beside or above the words) ——— */}
      <Panel id="welcome" side="left" words={48} className="items-end justify-center wide:items-center wide:justify-start">
        <div className="flex w-full max-w-xl flex-col items-center px-6 pb-6 text-center md:pb-14 wide:w-[46vw] wide:max-w-none wide:items-start wide:pb-0 wide:pl-[9vw] wide:pr-0 wide:text-left">
          <PanelHeading
            id="welcome"
            as="h1"
            className="whitespace-nowrap text-[clamp(2.2rem,11.2vw,4.75rem)] wide:text-[clamp(2.9rem,5.1vw,6.25rem)]"
          />
          <p data-rv className="landing-copy mt-5 max-w-[32rem] md:mt-7 md:short:mt-5">
            {sectionCopy("welcome").body}
          </p>
          <div data-rv className="pointer-events-auto mt-6 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:gap-4 flat:gap-2 md:mt-9 md:short:mt-7 md:flat:mt-4 wide:flex-wrap">
            <Link href={signupHref()} className="btn-primary justify-center whitespace-nowrap">
              {CTA.start}
            </Link>
            <Link href={DEMO_PATH} className="btn-ghost justify-center whitespace-nowrap">
              {CTA.demo}
            </Link>
          </div>
          <p data-rv className="mt-4 text-note text-bone/85 md:mt-5 md:text-copy md:flat:mt-3">
            {FREE_TIER_LINE}
          </p>
          {/* tall screens only: on short ones the buttons need the room */}
          <div data-rv className="mt-12 hidden items-center gap-4 wide:flex wide:short:hidden">
            <div className="scroll-line" />
            <span className="text-ui text-bone/75">Scroll to enter</span>
          </div>
        </div>
      </Panel>

      {/* ——— 1 · the space (sculpture holds the left of frame) ——— */}
      <RoomPanel id="space" side="right" />

      {/* ——— 2 · exhibitions ——— */}
      <RoomPanel id="exhibitions" side="left" />

      {/* ——— 3 · the work (interactive wall) ——— */}
      <RoomPanel id="work" side="left" words={46}>
        <p data-rv className="mt-4 text-copy text-gilt-bright md:mt-5 md:flat:mt-3">
          <span className="pointer-coarse:hidden">Click a piece on the wall to step closer.</span>
          <span className="hidden pointer-coarse:inline">Swipe across the wall, and tap a piece to step closer.</span>
        </p>
        <div data-rv className="pointer-events-auto mt-5">
          <WallWorks />
        </div>
      </RoomPanel>

      {/* ——— 4 · the AI curator (its cards hang above the words) ——— */}
      <Panel id="curator" side="foot" className="items-end justify-center">
        <div className="max-w-3xl px-6 pb-10 text-center md:pb-[8vh] md:short:pb-[5vh] [&_[data-label]]:short:hidden">
          <PanelHeading id="curator" className={ROOM_HEADING} />
          <p data-rv className="landing-copy mx-auto mt-4 max-w-[38rem] md:mt-5" style={{ textWrap: "balance" }}>
            {sectionCopy("curator").body}
          </p>
        </div>
      </Panel>

      {/* ——— 5 · the store ——— */}
      <RoomPanel id="store" side="left" />

      {/* ——— 6 · membership ——— */}
      <Panel id="membership" side="all" className="items-center-safe justify-center overflow-y-auto">
        <div className="w-full max-w-5xl px-5 py-3 md:px-10">
          <div className="mb-3 text-center md:mb-6 md:short:mb-3 [&_[data-label]]:mb-1.5 [&_[data-label]]:max-md:hidden [&_[data-label]]:low:hidden">
            <PanelHeading id="membership" className="text-[clamp(1.9rem,4vw,3.4rem)]" />
          </div>
          <Pricing />
        </div>
      </Panel>

      {/* ——— 7 · final room: the words inside the ring, the footer on its own ground ——— */}
      <Panel id="doors" side="ring" className="flex-col">
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <PanelHeading id="doors" className="text-[clamp(2.2rem,9vw,3.6rem)] wide:text-[clamp(2.4rem,min(4.4vw,7.4vh),5rem)]" />
          <div data-rv className="pointer-events-auto mt-8 flex flex-col items-center gap-3 md:short:mt-6 md:flat:mt-3 md:flat:gap-2">
            <Link href={signupHref()} className="btn-primary">
              {CTA.start}
            </Link>
            <p className="text-note text-bone/90 md:text-copy">{FREE_TIER_LINE}</p>
            <Link
              href="/contact"
              className="nav-link mt-1 text-copy text-bone underline flat:hidden decoration-bone/40 underline-offset-4 hover:decoration-gilt"
            >
              {CTA.curator}
            </Link>
          </div>
        </div>
        <SiteFooter landing className="pointer-events-auto w-full border-t border-bone/10 bg-ink/95 px-6 py-5 flat:gap-0 flat:py-2.5 flat:[&>p]:hidden" />
      </Panel>
    </div>
  );
}
