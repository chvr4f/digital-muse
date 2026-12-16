"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A modal built on <dialog>: the browser keeps focus inside, makes the page
 * behind inert, closes on Esc and hands focus back afterwards.
 *
 * - "center": a card in the middle (confirmations, upgrade notes)
 * - "drawer": a full-height panel from the right (edit forms)
 * - "left": the same from the left (the studio menu on phones)
 * - "full": the whole screen (the 3D preview)
 */
export default function Dialog({
  open,
  onClose,
  title,
  variant = "center",
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Announced when the dialog opens; show a visible heading inside as well. */
  title: string;
  variant?: "center" | "drawer" | "left" | "full";
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const placement = {
    center: "m-auto w-[calc(100%-2rem)] max-w-lg rounded-sm border border-gilt/25 bg-[#121110]",
    drawer: "my-0 ml-auto mr-0 h-dvh max-h-dvh w-full max-w-xl border-l border-bone/10 bg-[#0e0d0c]",
    left: "my-0 ml-0 mr-auto h-dvh max-h-dvh w-[min(20rem,86vw)] border-r border-bone/10 bg-[#0e0d0c]",
    full: "m-0 h-dvh max-h-none w-screen max-w-none bg-ink",
  }[variant];

  return (
    <dialog
      ref={ref}
      aria-label={title}
      // Esc: let React decide, so `open` stays the single source of truth
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // a click on the backdrop (the dialog element itself, outside its content) closes it
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`overflow-y-auto p-0 text-bone shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] backdrop:bg-ink/75 backdrop:backdrop-blur-sm ${placement} ${className}`}
    >
      {open ? children : null}
    </dialog>
  );
}

/** The ✕ in a dialog's corner. */
export function CloseButton({ onClick, label = "Close" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-bone/20 text-bone/70 transition-colors hover:border-gilt/60 hover:text-bone focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gilt focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <span aria-hidden>✕</span>
    </button>
  );
}
