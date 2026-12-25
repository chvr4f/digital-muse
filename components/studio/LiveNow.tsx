"use client";

import { useOthers } from "@/components/museum/useOthers";
import { CROWD } from "@/lib/presence";

/** For the artist, live: how many people are walking through the museum at this moment. Quiet when it's empty. */
export default function LiveNow({ museumId, className = "" }: { museumId: string; className?: string }) {
  const n = useOthers({ museumId, on: true, place: null }).length;
  return (
    <p role="status" className={`flex items-center gap-2.5 text-sm font-light text-bone/80 lining-nums ${n ? "" : "sr-only"} ${className}`}>
      {n ? (
        <>
          <span aria-hidden className="h-2 w-2 rounded-full bg-gilt motion-safe:animate-pulse" />
          {n === 1 ? "Someone is walking through right now" : `${n > CROWD ? `${CROWD}+` : n} people are walking through right now`}
        </>
      ) : null}
    </p>
  );
}
