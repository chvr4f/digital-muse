"use client";

import dynamic from "next/dynamic";
import type { MuseumIntent } from "@/lib/intent";
import type { MuseumViewer, PublicGuestbook, PublicMuseum } from "./types";

function Opening({ name }: { name: string }) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-5 bg-ink">
      <p className="font-display text-3xl font-light text-bone/85">{name}</p>
      <div className="h-px w-24 overflow-hidden bg-bone/10">
        <div className="h-full w-1/2 bg-gilt motion-safe:animate-pulse" />
      </div>
      <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">Opening the doors…</p>
    </div>
  );
}

// WebGL only exists in the browser
const MuseumWalk = dynamic(() => import("./MuseumWalk"), { ssr: false, loading: () => null });

/** The 3D museum, loaded in the browser; the same title card shows while its code arrives. */
export default function MuseumExperience({
  museum,
  viewer,
  guestbook,
  intent,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  guestbook: PublicGuestbook;
  /** What the visitor was doing before signing in, to finish now. */
  intent: MuseumIntent | null;
}) {
  return (
    <div className="relative h-dvh w-full">
      <div className="absolute inset-0">
        <Opening name={museum.name} />
      </div>
      <div className="absolute inset-0">
        <MuseumWalk museum={museum} viewer={viewer} guestbook={guestbook} intent={intent} />
      </div>
    </div>
  );
}
