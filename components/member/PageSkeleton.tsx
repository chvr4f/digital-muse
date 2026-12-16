/** Placeholder shapes while a signed-in page loads. */
export default function PageSkeleton() {
  return (
    <div className="relative isolate flex min-h-screen flex-col" aria-busy="true" aria-label="Loading">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />
      <div className="flex h-(--header-h) items-center justify-between px-6 md:px-12">
        <span className="font-display text-2xl tracking-[0.32em] text-bone/40">MUSE</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 motion-safe:animate-pulse">
        <div className="h-2.5 w-32 rounded-full bg-gilt/20" />
        <div className="h-12 w-full max-w-md rounded-sm bg-bone/8" />
        <div className="h-px w-24 bg-gilt/30" />
        <div className="h-3 w-full max-w-sm rounded-full bg-bone/6" />
        <div className="h-3 w-full max-w-xs rounded-full bg-bone/6" />
      </div>
    </div>
  );
}
