"use client";

import type { ReactNode } from "react";
import Dialog from "@/components/ui/Dialog";

/** "Are you sure?" for things that can't be undone. */
export default function Confirm({
  open,
  title,
  children,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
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
            Keep it
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center rounded-full border border-ember/60 bg-ember/10 px-8 py-4 text-xs uppercase tracking-[0.28em] text-ember transition-colors hover:bg-ember/20 disabled:opacity-60"
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
