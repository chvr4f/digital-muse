"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";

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
  story?: string | null;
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

    const onKey = (e: KeyboardEvent) => {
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
          exit={{ opacity: 0 }}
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

          <div
            className="flex h-full w-full max-w-6xl flex-col items-center gap-8 overflow-y-auto overscroll-contain px-6 py-20 md:flex-row md:items-center md:gap-16 md:overflow-visible md:px-16"
            onClick={(e) => e.stopPropagation()}
          >
            <motion.div
              initial={{ scale: 0.45, opacity: 0, y: 60 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={piece.src}
                alt={piece.title}
                className="max-h-[52vh] w-auto border-[6px] border-[#181510] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] md:max-h-[70vh]"
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ delay: 0.45, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-md"
            >
              <p className="museum-label mb-5">{piece.kicker}</p>
              <h3 id={titleId} className="headline text-4xl text-bone md:text-5xl">
                {piece.title}
              </h3>
              {piece.medium ? (
                <p className="mt-3 text-xs uppercase tracking-[0.25em] text-bone/40">{piece.medium}</p>
              ) : null}
              <div className="gilt-rule my-7 w-20" />
              {piece.story ? (
                <p className="whitespace-pre-line text-sm font-light leading-[1.9] text-bone/65 md:text-[0.9375rem]">
                  {piece.story}
                </p>
              ) : null}
              {piece.actions ? <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">{piece.actions}</div> : null}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
