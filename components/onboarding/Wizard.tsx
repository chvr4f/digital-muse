"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { addArtwork, goToStep } from "@/app/onboarding/actions";
import type { ArtworkItem, MuseumItem, OnboardingData, PlacementItem, RoomItem } from "@/app/onboarding/types";
import { createUploadQueue } from "@/lib/upload";
import { FormNotice } from "@/components/auth/fields";
import SignOutButton from "@/components/member/SignOutButton";
import Icon from "@/components/ui/Icon";
import { LIMIT_MESSAGE, STEP_COUNT, STEPS } from "./ui";
import StepName from "./StepName";
import StepUpload from "./StepUpload";
import StepDetails from "./StepDetails";
import StepStyle from "./StepStyle";
import StepHang from "./StepHang";
import StepWalk from "./StepWalk";
import StepPublish from "./StepPublish";

/** What every step gets: the shared state and a way to move on. */
export type StepProps = {
  data: OnboardingData;
  museum: MuseumItem | null;
  setMuseum: (museum: MuseumItem) => void;
  artworks: ArtworkItem[];
  setArtworks: (update: (prev: ArtworkItem[]) => ArtworkItem[]) => void;
  rooms: RoomItem[];
  placements: PlacementItem[];
  setHanging: (rooms: RoomItem[], placements: PlacementItem[]) => void;
  queue: ReturnType<typeof createUploadQueue>;
  /** Moves to another step and remembers it. Pass `saved` when the step's own action already stored it. */
  go: (step: number, options?: { saved?: boolean }) => Promise<void>;
  busy: boolean;
};

/**
 * The seven onboarding steps on one full-screen page. State lives here, so
 * uploads keep running while the member moves between steps; every step
 * saves to the database as it goes, so leaving and coming back resumes.
 */
export default function Wizard({ data }: { data: OnboardingData }) {
  const [step, setStep] = useState(() => Math.min(Math.max(data.museum?.onboarding_step ?? 1, 1), STEP_COUNT));
  const [museum, setMuseum] = useState(data.museum);
  const [artworks, setArtworksState] = useState(data.artworks);
  const [rooms, setRooms] = useState(data.rooms);
  const [placements, setPlacements] = useState(data.placements);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setArtworks = useCallback((update: (prev: ArtworkItem[]) => ArtworkItem[]) => setArtworksState(update), []);
  const setHanging = useCallback((r: RoomItem[], p: PlacementItem[]) => {
    setRooms(r);
    setPlacements(p);
  }, []);

  const [queue] = useState(() =>
    createUploadQueue(data.userId, async (artwork) => {
      const result = await addArtwork(artwork);
      if (result.ok) {
        setArtworksState((prev) => [...prev, result.artwork]);
        return { ok: true, artworkId: result.artwork.id };
      }
      return result.code === "plan_limit"
        ? { ok: false, error: LIMIT_MESSAGE, stop: true }
        : { ok: false, error: result.error };
    }),
  );

  // closing the tab mid-upload loses those uploads: ask first
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const uploading = items.some((it) => it.status !== "done" && it.status !== "error");
  useEffect(() => {
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  const go = useCallback(async (next: number, options?: { saved?: boolean }) => {
    setError(null);
    if (!options?.saved) {
      setBusy(true);
      const result = await goToStep(next).finally(() => setBusy(false));
      if (!result.ok) {
        setError(result.error);
        return;
      }
    }
    setStep(next);
    window.scrollTo({ top: 0 });
  }, []);

  const props: StepProps = {
    data,
    museum,
    setMuseum,
    artworks,
    setArtworks,
    rooms,
    placements,
    setHanging,
    queue,
    go,
    busy,
  };

  const fullBleed = step === 6;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate flex min-h-screen flex-col">
        <div aria-hidden className="skylight fixed inset-0 -z-10" />

        {/* thin gold progress bar */}
        <div
          role="progressbar"
          aria-label="Setup progress"
          aria-valuemin={1}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step}
          aria-valuetext={`Step ${step} of ${STEP_COUNT}: ${STEPS[step - 1]}`}
          className="fixed inset-x-0 top-0 z-50 h-0.5 bg-bone/5"
        >
          <div
            className="h-full bg-linear-to-r from-gilt-deep via-gilt to-gilt-bright transition-[width] duration-700 ease-out"
            style={{ width: `${(step / STEP_COUNT) * 100}%` }}
          />
        </div>

        <header
          className={`z-40 flex h-(--header-h) shrink-0 items-center justify-between gap-6 px-5 md:px-10 xl:px-12 ${
            fullBleed ? "absolute inset-x-0 top-0 bg-linear-to-b from-ink/85 via-ink/45 to-transparent" : "sticky top-0 border-b border-bone/10 bg-ink/95"
          }`}
        >
          <Link href="/" className="font-display text-2xl tracking-[0.32em] text-bone">
            MUSE
          </Link>
          <ol className="hidden items-center gap-1 lg:flex" aria-label="Steps">
            {STEPS.map((label, i) => {
              const n = i + 1;
              const done = n < step;
              const inside = (
                <>
                  <span
                    aria-hidden
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-note font-medium lining-nums ${
                      n === step ? "bg-gilt text-ink" : done ? "bg-gilt/20 text-gilt" : "bg-bone/8 text-stone"
                    }`}
                  >
                    {done ? <Icon name="check" className="h-3.5 w-3.5" /> : n}
                  </span>
                  {label}
                </>
              );
              const shape = "flex min-h-9 items-center gap-2 rounded-full px-2 text-ui font-medium";
              return (
                <li key={label} aria-current={n === step ? "step" : undefined}>
                  {/* back to anything already done; the way forward is each step's own button */}
                  {done ? (
                    <button
                      type="button"
                      onClick={() => void go(n)}
                      disabled={busy}
                      aria-label={`Back to step ${n}: ${label}`}
                      className={`${shape} text-ash transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gilt`}
                    >
                      {inside}
                    </button>
                  ) : (
                    <span className={`${shape} ${n === step ? "text-bone" : "text-stone"}`}>{inside}</span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="ml-auto text-ui text-ash lining-nums lg:hidden">
            Step {step} of {STEP_COUNT}
          </p>
          <SignOutButton />
        </header>

        {error ? (
          <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-5">
            <div className="w-full max-w-md">
              <FormNotice>{error}</FormNotice>
            </div>
          </div>
        ) : null}

        <main className={fullBleed ? "fixed inset-0" : "flex flex-1 justify-center px-5 pt-10 md:px-10 md:pt-14"}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className={fullBleed ? "h-full w-full" : "flex w-full max-w-5xl flex-col"}
            >
              {step === 1 && <StepName {...props} />}
              {step === 2 && <StepUpload {...props} />}
              {step === 3 && <StepDetails {...props} />}
              {step === 4 && <StepStyle {...props} />}
              {step === 5 && <StepHang {...props} />}
              {step === 6 && <StepWalk {...props} />}
              {step === 7 && <StepPublish {...props} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
