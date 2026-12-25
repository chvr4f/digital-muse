"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import CrashGuard from "@/components/ui/CrashGuard";
import type { MuseumIntent } from "@/lib/intent";
import { useWebgl } from "@/lib/useWebgl";
import MuseumPlain from "./MuseumPlain";
import type { MuseumViewer, PublicGuestbook, PublicMuseum } from "./types";

function Opening({ name, page }: { name: string; page: string | null }) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-5 bg-ink">
      <p className="font-display text-3xl font-light text-bone/85">{name}</p>
      <div className="h-px w-24 overflow-hidden bg-bone/10">
        <div className="h-full w-1/2 bg-gilt motion-safe:animate-pulse" />
      </div>
      <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">Opening the doors…</p>
      <noscript>
        {page ? (
          <a href={page} className="mt-4 block text-sm text-gilt underline underline-offset-4">
            The rooms need JavaScript. See the museum as a page
          </a>
        ) : (
          <p className="mt-4 text-sm text-bone/75">The rooms need JavaScript.</p>
        )}
      </noscript>
    </div>
  );
}

// WebGL only exists in the browser
const MuseumWalk = dynamic(() => import("./MuseumWalk"), { ssr: false, loading: () => null });

const never = () => () => {};
const askedInAddress = () => new URLSearchParams(window.location.search).get("as") === "page";

/** The address with or without `as=page`, so that the page can be passed on, or loaded again, as it is. */
function setAddress(asPage: boolean) {
  const url = new URL(window.location.href);
  if (asPage) url.searchParams.set("as", "page");
  else url.searchParams.delete("as");
  window.history.replaceState(null, "", url);
}

/**
 * A museum, walked in 3D or read as a page: the page when it's asked for (`?as=page`), where
 * the browser can't draw the rooms, and when they break. The same title card shows while the
 * walk's code arrives.
 */
export default function MuseumExperience({
  museum,
  viewer,
  guestbook,
  intent,
  asPage = false,
  text,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  guestbook: PublicGuestbook;
  /** What the visitor was doing before signing in, to finish now. */
  intent: MuseumIntent | null;
  asPage?: boolean;
  /** The museum in words, for screen readers and search engines, beside the 3D. */
  text: ReactNode;
}) {
  const webgl = useWebgl();
  // pages built ahead of time (the demo) can't read the address on the server
  const asked = useSyncExternalStore(never, askedInAddress, () => asPage);
  const [chosen, setPage] = useState<boolean | null>(null);
  const page = chosen ?? asked;
  const [broke, setBroke] = useState(false);

  const read = () => {
    setPage(true);
    setAddress(true);
    window.scrollTo(0, 0);
  };
  const walk = () => {
    setBroke(false);
    setPage(false);
    setAddress(false);
  };

  if (page || broke || webgl === false) {
    return (
      <MuseumPlain
        museum={museum}
        viewer={viewer}
        guestbook={guestbook}
        intent={intent}
        why={webgl === false ? "cannot" : broke ? "broke" : "asked"}
        onWalk={walk}
      />
    );
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-ink">
      {text}
      <div className="absolute inset-0">
        <Opening name={museum.name} page={museum.demo ? null : `/m/${museum.slug}?as=page`} />
      </div>
      <div className="absolute inset-0">
        <CrashGuard onCrash={() => setBroke(true)}>
          <MuseumWalk museum={museum} viewer={viewer} guestbook={guestbook} intent={intent} onRead={read} />
        </CrashGuard>
      </div>
    </main>
  );
}
