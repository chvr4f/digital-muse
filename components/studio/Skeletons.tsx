import type { ReactNode } from "react";

/** Placeholder shapes while a studio page loads (the sidebar stays in place). */
function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-10 motion-safe:animate-pulse">
      <div className="flex flex-col gap-4">
        <div className="h-2.5 w-28 rounded-full bg-gilt/20" />
        <div className="h-10 w-full max-w-sm rounded-sm bg-bone/8" />
        <div className="h-3 w-full max-w-md rounded-full bg-bone/5" />
      </div>
      {children}
    </div>
  );
}

const block = "rounded-sm border border-bone/5 bg-bone/[0.04]";

export function HomeSkeleton() {
  return (
    <Frame label="Loading your studio">
      <div className={`h-64 ${block}`} />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-28 ${block}`} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-24 ${block}`} />
        ))}
      </div>
    </Frame>
  );
}

export function GridSkeleton() {
  return (
    <Frame label="Loading your artworks">
      <div className="flex flex-wrap gap-4">
        <div className="h-10 w-64 rounded-sm bg-bone/5" />
        <div className="h-10 w-40 rounded-sm bg-bone/5" />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className={`aspect-square ${block}`} />
        ))}
      </div>
    </Frame>
  );
}

export function RoomsSkeleton() {
  return (
    <Frame label="Loading your rooms">
      {[0, 1].map((i) => (
        <div key={i} className={`h-36 ${block}`} />
      ))}
    </Frame>
  );
}

export function EditorSkeleton() {
  return (
    <Frame label="Loading the room">
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <div className={`h-96 ${block}`} />
        <div className="flex flex-col gap-6">
          <div className={`aspect-[22/6] ${block}`} />
          <div className={`mx-auto aspect-[14/6] w-2/3 ${block}`} />
          <div className={`aspect-[22/6] ${block}`} />
        </div>
      </div>
    </Frame>
  );
}

export function SettingsSkeleton() {
  return (
    <Frame label="Loading your settings">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`h-56 ${block}`} />
      ))}
    </Frame>
  );
}

export function GuestbookSkeleton() {
  return (
    <Frame label="Loading your guestbook">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`h-24 ${block}`} />
      ))}
    </Frame>
  );
}

export function ListSkeleton() {
  return (
    <Frame label="Loading">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`h-32 ${block}`} />
      ))}
    </Frame>
  );
}

export function VisitorsSkeleton() {
  return (
    <Frame label="Loading your visitors">
      <div className="h-10 w-64 rounded-sm bg-bone/5" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-32 ${block}`} />
        ))}
      </div>
      <div className={`h-80 ${block}`} />
      <div className={`h-64 ${block}`} />
    </Frame>
  );
}

export function ShareSkeleton() {
  return (
    <Frame label="Loading your share kit">
      <div className={`h-44 ${block}`} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`h-56 ${block}`} />
        <div className={`h-56 ${block}`} />
      </div>
    </Frame>
  );
}
