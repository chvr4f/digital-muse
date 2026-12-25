"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import AudioGuide, { type Recording } from "./AudioGuide";

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** What the viewing room shows: the image and its wall text. */
export type ViewerPiece = {
  /** Changes when another piece opens. */
  key: string | number;
  src: string;
  title: string;
  /** The line above the title, e.g. "Rosa Ortega — 2021". */
  kicker: string;
  medium?: string | null;
  /** The curator's note for the piece in this room, above the artist's story. */
  note?: string | null;
  story?: string | null;
  /** The artist's recording about it; `listening` starts it at once. */
  audio?: Recording | null;
  listening?: boolean;
  /** Links under the story (acquire, buy…). */
  actions?: ReactNode;
};

/**
 * Fullscreen viewing room. Clicking a painting on the wall zooms the piece
 * out of the museum and into a private dark room with its wall text.
 * Used by the landing page and by every member's museum.
 */
export default function ArtworkViewer({ piece, onClose }: { piece: ViewerPiece | null; onClose: () => void }) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const open = piece !== null;

  // a modal dialog: focus moves in, Tab cycles inside, Esc closes, focus goes back on close
  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // the dialog itself takes focus (no ring on the close button for mouse and touch); Tab reaches the controls
    dialog.current?.focus({ preventScroll: true });

    // a dialog opened over the viewing room (the sign-in card) has the keys and focus until it closes
    const dialogOpen = () => document.querySelector("dialog[open]") !== null;
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpen()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const items = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0,
      );
      if (items.length === 0) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = dialog.current.contains(active);
      if (e.shiftKey && (!inside || active === first || active === dialog.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (!inside || active === last)) {
        e.preventDefault();
        first.focus();
      }
    };
    // focus that lands outside (a click on the page behind, a script) is pulled back in
    const onFocusIn = (e: FocusEvent) => {
      if (dialogOpen()) return;
      if (dialog.current && !dialog.current.contains(e.target as Node)) {
        dialog.current.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {piece && (
        <motion.div
          key={piece.key}
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          // Lenis is stopped while this is open; let its own scrolling (phones) through
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
          transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060606]/97 outline-none backdrop-blur-xl"
          onClick={onClose}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-6 top-6 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-bone/20 text-bone/70 transition-all duration-300 hover:border-gilt/60 hover:text-gilt md:right-10 md:top-10"
          >
            ✕
          </button>

          {/* scrolls when stacked (narrow screens); the inner column centres without clipping the top. A click
              beside the picture and its text closes, as on the backdrop */}
          <div className="h-full w-full overflow-y-auto overscroll-contain min-[900px]:overflow-hidden">
            <div
              className="mx-auto flex min-h-full w-full max-w-[110rem] flex-col items-center justify-center gap-8 px-6 pb-14 pt-20 min-[900px]:h-full min-[900px]:flex-row min-[900px]:gap-14 min-[900px]:px-14 min-[900px]:py-12">
              {/* the picture: as large as fits, never wider than 60% of the screen, never cropped */}
              <motion.div
                initial={{ scale: 0.45, opacity: 0, y: 60 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.3 } }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="flex w-full min-w-0 justify-center min-[900px]:w-auto min-[900px]:max-w-[60vw] min-[900px]:flex-[0_1_auto]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={piece.src}
                  alt={piece.title}
                  className="block h-auto max-h-[55vh] w-auto max-w-full border-[6px] border-[#181510] object-contain shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] min-[900px]:max-h-[80vh]"
                />
              </motion.div>

              {/* the wall text: at least 320px wide, scrolls on its own if the story is long */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                transition={{ delay: 0.45, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xl min-[900px]:max-h-[80vh] min-[900px]:w-[clamp(320px,30vw,28rem)] min-[900px]:shrink-0 min-[900px]:overflow-y-auto min-[900px]:overscroll-contain"
              >
                <p className="museum-label mb-5">{piece.kicker}</p>
                <h3 id={titleId} className="headline break-words text-4xl text-bone md:text-5xl">
                  {piece.title}
                </h3>
                {piece.medium ? (
                  <p className="mt-3 text-xs uppercase tracking-[0.2em] text-bone/70">{piece.medium}</p>
                ) : null}
                <div className="gilt-rule my-7 w-20" />
                {piece.audio ? <AudioGuide recording={piece.audio} title={piece.title} startNow={piece.listening} className="mb-7" /> : null}
                {piece.note ? (
                  <div className="mb-7">
                    <p className="mb-2 text-xs uppercase tracking-[0.2em] text-bone/70">Curator&apos;s note</p>
                    <p className="font-display text-lg font-light italic leading-relaxed text-bone/90">{piece.note}</p>
                  </div>
                ) : null}
                {piece.story ? (
                  <p className="whitespace-pre-line break-words text-[0.9375rem] leading-[1.75] text-bone/85 md:text-base">
                    {piece.story}
                  </p>
                ) : null}
                {piece.actions ? <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">{piece.actions}</div> : null}
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
