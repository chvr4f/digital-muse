"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  SECTIONS,
  SECTION_COUNT,
  nearestSection,
  registerSectionTargets,
  scrollToSection,
  sectionIndex,
} from "@/lib/sections";
import { PLANS, signupHref } from "@/lib/plans";
import SiteFooter from "@/components/ui/SiteFooter";

gsap.registerPlugin(ScrollTrigger);

/**
 * Each panel's share of its own scroll range: rise in, hold fully shown while
 * the camera crosses the room, dissolve. A long hold means a quick wheel flick
 * still comes to rest on readable text.
 */
const REVEAL = 0.25;
const HOLD = 0.5;
const LEAVE = 0.25;
/** The hero stays fully shown for this share of its range before dissolving. */
const HERO_HOLD = 0.35;

/**
 * The editorial layer. Eight invisible spacers give the page its 800vh of
 * scroll; the visible panels are fixed to the viewport and choreographed by
 * ScrollTrigger against those spacers — rising, unblurring, dissolving as the
 * camera walks from room to room behind them.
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

        if (index === 0) {
          // hero: visible on load, holds, then dissolves upward as the walk begins
          gsap.set(panel, { autoAlpha: 1 });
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
          }).set(panel, { autoAlpha: 0 });
          stops[index] = { tl, at: 0 };
          return;
        }

        gsap.set(panel, { autoAlpha: 0 });
        const isLast = index === SECTION_COUNT - 1;
        // start/end offsets tuned so each panel is visible while the camera
        // is inside that panel's room, with no crossfade between neighbors
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: spacer,
            start: "top 40%",
            end: isLast ? "bottom bottom" : "bottom 40%",
            scrub: true,
          },
        });
        tl.to(panel, { autoAlpha: 1, duration: 0.06, ease: "none" }).fromTo(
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
          .to(panel, { autoAlpha: 0, duration: 0.04 }, "-=0.04");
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

    // only the current room's panel can be focused or read out; the faded ones are inert
    const panels = root.current?.querySelectorAll<HTMLElement>("[data-panel]") ?? [];
    let current = -1;
    const syncCurrent = () => {
      const index = nearestSection(window.scrollY)?.index ?? 0;
      if (index === current) return;
      current = index;
      panels.forEach((panel) => {
        const away = Number(panel.dataset.panel) !== index;
        panel.inert = away;
        if (away) panel.setAttribute("aria-hidden", "true");
        else panel.removeAttribute("aria-hidden");
      });
    };
    syncCurrent();
    window.addEventListener("scroll", syncCurrent, { passive: true });
    window.addEventListener("resize", syncCurrent);

    // arriving on /#membership etc.: start the walk in that room
    const hash = window.location.hash.slice(1);
    if (sectionIndex(hash) > 0) {
      ScrollTrigger.refresh(); // trigger positions aren't measured until the first refresh
      scrollToSection(hash, { immediate: true });
    }

    return () => {
      window.removeEventListener("scroll", syncCurrent);
      window.removeEventListener("resize", syncCurrent);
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

      {/* ——— 0 · hero, at the museum doors ——— */}
      <section data-panel="0" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-center-safe justify-center">
        <div className="flex max-w-4xl flex-col items-center px-6 text-center">
          <p data-rv className="museum-label mb-8 short:mb-6">
            Welcome to Muse
          </p>
          <h1 data-rv className="headline text-bone" style={{ fontSize: "clamp(3rem, 8.5vw, 7.5rem)" }}>
            Your Art.
            <br />
            <span className="italic text-bone/90">Your Digital Museum.</span>
          </h1>
          <p data-rv className="text-scrim mt-8 max-w-md text-sm font-light leading-relaxed tracking-wide text-bone/60 short:mt-6 md:text-base">
            Transform your artwork into immersive digital exhibitions powered by AI.
          </p>
          <div data-rv className="pointer-events-auto mt-12 flex flex-col items-center gap-4 short:mt-9 sm:flex-row">
            <Link href={signupHref()} className="btn-primary">
              Start Your Museum
            </Link>
            <Link href="/demo" className="btn-ghost">
              Explore Demo Exhibition
            </Link>
          </div>
          <div data-rv className="mt-16 flex flex-col items-center gap-3 short:mt-9">
            <span className="text-[0.625rem] uppercase tracking-[0.4em] text-bone/40">Scroll to enter</span>
            <div className="scroll-line" />
          </div>
        </div>
      </section>

      {/* ——— 1 · the space (sculpture holds the left of frame) ——— */}
      <section data-panel="1" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-center justify-end">
        <div className="max-w-xl px-8 text-right md:px-[9vw]">
          <p data-rv className="museum-label mb-6">
            01 — The Space
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.2rem)" }}>
            Architecture for the digital age.
          </h2>
          <div data-rv className="gilt-rule my-8 ml-auto w-24" />
          <p data-rv className="ml-auto max-w-md text-sm font-light leading-relaxed text-bone/60 md:text-base">
            Every Muse museum is a real place — light, stone, and silence rendered for the browser.
            Your visitors don&rsquo;t scroll a feed. They walk your halls.
          </p>
        </div>
      </section>

      {/* ——— 2 · exhibitions ——— */}
      <section data-panel="2" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-center">
        <div className="max-w-xl px-8 md:px-[9vw]">
          <p data-rv className="museum-label mb-6">
            02 — Exhibitions
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.2rem)" }}>
            Every collection deserves a wing of its own.
          </h2>
          <div data-rv className="gilt-rule my-8 w-24" />
          <p data-rv className="max-w-md text-sm font-light leading-relaxed text-bone/60 md:text-base">
            Compose unlimited rooms. Sequence the walk. Decide what your visitor sees first, and
            what they discover last — the way a curator would.
          </p>
        </div>
      </section>

      {/* ——— 3 · the work (interactive wall) ——— */}
      <section data-panel="3" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-end">
        <div className="max-w-xl px-8 pb-[14vh] md:px-[9vw]">
          <p data-rv className="museum-label mb-6">
            03 — The Work
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.2rem)" }}>
            Closer than any gallery allows.
          </h2>
          <div data-rv className="gilt-rule my-8 w-24" />
          <p data-rv className="max-w-md text-sm font-light leading-relaxed text-bone/60 md:text-base">
            Deep zoom, provenance, and the story behind every piece.
          </p>
          <p data-rv className="mt-5 text-[0.6875rem] uppercase tracking-[0.3em] text-gilt/80">
            <span className="pointer-coarse:hidden">Move your cursor across the wall — click a piece to step closer</span>
            <span className="hidden pointer-coarse:inline">Swipe across the wall — tap a piece to step closer</span>
          </p>
        </div>
      </section>

      {/* ——— 4 · the AI curator ——— */}
      <section data-panel="4" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-end justify-center">
        <div className="max-w-2xl px-8 pb-[12vh] text-center">
          <p data-rv className="museum-label mb-6">
            04 — The Curator
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.2rem)" }}>
            An AI that hangs your show.
          </h2>
          <div data-rv className="gilt-rule mx-auto my-8 w-24" />
          <p data-rv className="mx-auto max-w-lg text-sm font-light leading-relaxed text-bone/60 md:text-base">
            Muse reads palette, texture, and theme across your entire body of work — then arranges
            it into exhibitions with a narrative arc. Watch it think.
          </p>
        </div>
      </section>

      {/* ——— 5 · the store (text on the plain left wall; on phones, the floor below the ring) ——— */}
      <section data-panel="5" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-end md:items-center">
        <div className="max-w-xl px-8 pb-[7vh] md:px-[9vw] md:pb-0">
          <p data-rv className="museum-label mb-6">
            05 — The Store
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.2rem)" }}>
            From admiration to acquisition.
          </h2>
          <div data-rv className="gilt-rule my-6 w-24 md:my-8" />
          <p data-rv className="text-scrim max-w-md text-sm font-light leading-relaxed text-bone/60 md:text-base">
            Sell originals, editions, and prints from inside the exhibition itself. Muse handles
            checkout, fulfillment, and payouts — you keep the wall label.
          </p>
        </div>
      </section>

      {/* ——— 6 · membership ——— */}
      <section data-panel="6" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-center-safe justify-center">
        <div className="w-full max-w-5xl px-6">
          <div className="mb-6 text-center md:mb-14 md:short:mb-8">
            <p data-rv className="museum-label mb-5">
              06 — Membership
            </p>
            <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2rem, 4vw, 3.6rem)" }}>
              Choose your wing.
            </h2>
          </div>
          {/* phones: one card at a time, swipe sideways (the next card peeks in); md+: three columns */}
          <div className="pointer-events-auto -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 [scrollbar-width:none] md:pointer-events-none md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {PLANS.map((p) => (
              <div
                key={p.tier}
                data-rv
                className={`pointer-events-auto w-[80%] shrink-0 snap-center rounded-sm border p-5 backdrop-blur-md transition-colors duration-500 md:w-auto md:p-9 md:short:p-7 ${
                  p.featured
                    ? "border-gilt/60 bg-[#141210]/70 shadow-[0_0_60px_-20px_rgba(201,169,110,0.35)]"
                    : "border-bone/10 bg-[#0e0e10]/60 hover:border-bone/25"
                }`}
              >
                <p className={`text-[0.625rem] uppercase tracking-[0.35em] ${p.featured ? "text-gilt" : "text-bone/50"}`}>
                  {p.tier}
                </p>
                <p className="font-display mt-3 text-4xl font-light text-bone md:mt-5 md:text-5xl md:short:mt-4">
                  {p.price}
                  <span className="ml-2 align-middle text-xs tracking-widest text-bone/40">{p.cadence}</span>
                </p>
                <p className="mt-3 text-[0.8125rem] font-light leading-relaxed text-bone/55 md:mt-4 md:min-h-14">{p.copy}</p>
                <ul className="mt-6 hidden space-y-2.5 border-t border-bone/10 pt-6 md:block short:mt-5 short:pt-5">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-baseline gap-3 text-[0.8125rem] font-light text-bone/70">
                      <span className="text-[0.5rem] text-gilt">◆</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Link
                  href={signupHref(p.slug)}
                  className={`mt-5 block rounded-full py-3 text-center text-[0.6875rem] uppercase tracking-[0.28em] transition-all duration-500 md:mt-8 md:short:mt-6 ${
                    p.featured
                      ? "bg-linear-to-r from-[#ddc294] to-[#b9945c] text-[#0c0b09] hover:brightness-110"
                      : "border border-bone/20 text-bone/80 hover:border-gilt/60 hover:text-gilt"
                  }`}
                >
                  {p.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ——— 7 · final room ——— */}
      <section data-panel="7" className="pointer-events-none fixed inset-x-0 top-(--header-h) bottom-0 z-20 flex items-center-safe justify-center">
        <div className="flex max-w-3xl flex-col items-center px-6 text-center">
          <p data-rv className="museum-label mb-8">
            The doors are open
          </p>
          <h2 data-rv className="headline text-bone" style={{ fontSize: "clamp(2.6rem, 6vw, 5.5rem)" }}>
            Build the museum
            <br />
            <span className="italic">your work deserves.</span>
          </h2>
          <div data-rv className="pointer-events-auto mt-12 flex flex-col items-center gap-4 sm:flex-row">
            <Link href={signupHref()} className="btn-primary">
              Start Your Museum
            </Link>
            <Link href="/contact" className="btn-ghost">
              Talk to a Human Curator
            </Link>
          </div>
          <div data-rv className="pointer-events-auto mt-16 short:mt-12">
            <SiteFooter note="Muse © 2026 — Free forever for your first room. No card required." />
          </div>
        </div>
      </section>
    </div>
  );
}
