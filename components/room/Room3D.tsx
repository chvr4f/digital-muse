"use client";

import dynamic from "next/dynamic";
import type { ComponentProps, ReactNode } from "react";
import CrashGuard from "@/components/ui/CrashGuard";
import { useWebgl } from "@/lib/useWebgl";
import type RoomCanvasType from "./RoomCanvas";

const Opening = () => (
  <div className="flex h-full w-full items-center justify-center bg-ink">
    <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55 motion-safe:animate-pulse">Opening the room…</p>
  </div>
);
const RoomCanvas = dynamic(() => import("./RoomCanvas"), { ssr: false, loading: Opening });

/** 3D where the browser can draw it; words in its place where it can't, or when it breaks. */
export function Drawn({ instead, children }: { instead?: ReactNode; children: ReactNode }) {
  const webgl = useWebgl();
  const words = (
    <div role="note" className="flex h-full w-full flex-col items-center justify-center gap-3 bg-ink px-8 text-center">
      <p className="font-display text-xl font-light text-bone/85">The 3D view can&apos;t open here.</p>
      <p className="max-w-sm text-[0.8125rem] font-light leading-relaxed text-bone/60">
        {instead ?? "This browser can't draw it just now. Everything you hang is saved all the same; visitors on other devices walk through it as usual."}
      </p>
    </div>
  );
  if (webgl === null) return <Opening />;
  if (!webgl) return words;
  return <CrashGuard fallback={words}>{children}</CrashGuard>;
}

/** A walkable room. */
export default function Room3D(props: ComponentProps<typeof RoomCanvasType>) {
  return (
    <Drawn>
      <RoomCanvas {...props} />
    </Drawn>
  );
}
