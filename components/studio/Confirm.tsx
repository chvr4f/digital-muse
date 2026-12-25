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
      <div className="flex flex-col gap-4 p-6 md:p-8">
        <h2 className="font-display text-[1.875rem] leading-tight text-bone text-balance">{title}</h2>
        <div className="text-copy text-ash">{children}</div>
        <div className="flex flex-wrap items-center justify-end gap-3 pt-3">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`${tone === "go" ? "btn-primary" : "btn-danger"} disabled:opacity-60`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
