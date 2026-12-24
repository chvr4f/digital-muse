"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Tab and Shift+Tab go round the dialog's own controls and never out of it, in
 * every browser (Safari otherwise skips buttons and links, and lets Tab leave for
 * the browser's toolbar). A radio group is one stop, at its chosen option.
 */
function trapTab(e: KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== "Tab") return;
  // a dialog opened from inside this one keeps Tab to itself
  if ((e.target as Element).closest("dialog") !== e.currentTarget) return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    if (el.getClientRects().length === 0) return false;
    if (el instanceof HTMLInputElement && el.type === "radio" && !el.checked) {
      return !e.currentTarget.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`);
    }
    return true;
  });
  if (items.length === 0) return;
  e.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === -1 || at === items.length - 1 ? 0 : at + 1;
  items[next].focus();
}

/**
 * A modal built on <dialog>: focus stays inside (see trapTab), the page behind
 * is inert, Esc closes it and focus goes back afterwards.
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
      onKeyDown={trapTab}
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
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border lg:h-9 lg:w-9 border-bone/20 text-bone/70 transition-colors hover:border-gilt/60 hover:text-bone focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gilt focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
    >
      <span aria-hidden>✕</span>
    </button>
  );
}
