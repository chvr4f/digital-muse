import { useEffect, useRef } from "react";
import { StayClock, type StayPlace } from "@/lib/stay";

/** Nothing touched for this long, with no tour or recording running: they've stepped away from the screen. */
const IDLE_MS = 60_000;
const listening = () => [...document.querySelectorAll("audio")].some((a) => !a.paused);
const TICK_MS = 1000;
const SIGNS_OF_LIFE = ["pointermove", "pointerdown", "keydown", "wheel", "touchmove"] as const;

/**
 * Counts how long this visitor stays, in which rooms and in front of which pieces, while the
 * page is on screen and someone is there; sent when they look away or leave (lib/stay.ts).
 * `watching`: the guided tour is walking for them, so sitting still isn't being away; nor is
 * listening to the audio guide.
 */
export function useStay({
  museumId,
  slug,
  counts,
  watching,
  place,
}: {
  museumId: string;
  slug: string;
  /** Not for the artist's own visits, previews or the demo. */
  counts: boolean;
  watching: boolean;
  place: StayPlace;
}) {
  const now = useRef({ place, watching });
  useEffect(() => {
    now.current = { place, watching };
  });

  useEffect(() => {
    if (!counts) return;
    const clock = new StayClock();
    let alive = performance.now();
    const touch = () => {
      alive = performance.now();
    };
    const tick = () => {
      const { place, watching } = now.current;
      const here = document.visibilityState === "visible" && (watching || performance.now() - alive < IDLE_MS || listening());
      clock.tick(performance.now() / 1000, here ? place : null);
    };
    const send = () => {
      const report = clock.take();
      if (!report) return;
      const body = JSON.stringify({ museumId, embedded: window.self !== window.top, ...report });
      navigator.sendBeacon?.(`/m/${slug}/stay`, new Blob([body], { type: "application/json" }));
    };
    const lookAway = () => {
      if (document.visibilityState === "hidden") {
        // the last second counts too, though the page is hidden by now
        clock.tick(performance.now() / 1000, performance.now() - alive < IDLE_MS || now.current.watching ? now.current.place : null);
        send();
      } else {
        clock.tick(performance.now() / 1000, null);
        touch();
      }
    };
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", lookAway);
    window.addEventListener("pagehide", send);
    for (const sign of SIGNS_OF_LIFE) window.addEventListener(sign, touch, { passive: true });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", lookAway);
      window.removeEventListener("pagehide", send);
      for (const sign of SIGNS_OF_LIFE) window.removeEventListener(sign, touch);
      send();
    };
  }, [museumId, slug, counts]);
}
