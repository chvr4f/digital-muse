"use client";

import { useEffect, useState } from "react";

/** A short line about something that didn't work, or (ok) that did. */
export type Notice = { text: string; ok?: boolean };
export type Say = (notice: Notice | null) => void;

/** One notice at a time; it goes after a few seconds. */
export function useNotice(): [Notice | null, Say] {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice];
}

/** Above everything else, the viewing room too, so it is seen where it was clicked (and read out). */
export function NoticeLine({ notice }: { notice: Notice | null }) {
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-5 z-[60] flex justify-center px-4 md:top-8">
      {notice ? (
        <p
          className={`pointer-events-auto max-w-md rounded-sm border bg-ink/90 px-5 py-3 text-center text-[0.8125rem] font-light leading-relaxed text-bone/85 backdrop-blur-md ${
            notice.ok ? "border-gilt/35" : "border-ember/30"
          }`}
        >
          {notice.text}
        </p>
      ) : null}
    </div>
  );
}

/** Passing something on: the phone's share sheet where there is one, else the link copied. */
export async function passOn({ path, title, text }: { path: string; title: string; text: string }, say: Say) {
  const url = `${window.location.origin}${path}`;
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      // closing the share sheet isn't a failure; anything else falls back to copying
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    say({ text: "Link copied. Send it to someone who'd like it.", ok: true });
  } catch {
    say({ text: `Couldn't copy the link. It's ${url}` });
  }
}
