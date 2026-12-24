"use client";

import type { ReactNode } from "react";
import Dialog from "@/components/ui/Dialog";

/**
 * "Are you sure?" before a step that matters. `danger` (the default) is for things
 * that can't be undone; `go` is for a step forward taken knowingly, like opening
 * an unfinished museum.
 */
export default function Confirm({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Keep it",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "go";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onClose={busy ? () => {} : onCancel} title={title}>
      <div className="flex flex-col gap-5 p-7 md:p-9">
        <h2 className="font-display text-3xl font-light text-bone">{title}</h2>
        <div className="text-sm font-light leading-relaxed text-bone/60">{children}</div>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-3">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={
              tone === "go"
                ? "btn-primary disabled:opacity-60"
                : "inline-flex items-center rounded-full border border-ember/60 bg-ember/10 px-8 py-4 text-xs uppercase tracking-[0.28em] text-ember transition-colors hover:bg-ember/20 disabled:opacity-60"
            }
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
