"use client";

import { useState } from "react";

/** Copies this page's address (or the one given), and says so. */
export default function CopyLink({ url, className = "btn-ghost btn-compact", children = "Copy link" }: { url?: string; className?: string; children?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url ?? window.location.href);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 2400);
  };
  return (
    <button type="button" onClick={copy} className={className}>
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : children}</span>
    </button>
  );
}
