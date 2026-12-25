/** Placeholder shapes while a signed-in page loads. */
export default function PageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col" aria-busy="true" aria-label="Loading">
      <div className="flex h-(--header-h) items-center border-b border-bone/10 px-5 md:px-10 xl:px-12">
        <span className="font-display text-2xl tracking-[0.32em] text-stone">MUSE</span>
      </div>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-5 pt-10 motion-safe:animate-pulse md:px-10 md:pt-14">
        <div className="h-12 w-full max-w-sm rounded-md bg-bone/8" />
        <div className="h-4 w-full max-w-lg rounded-md bg-bone/6" />
        <div className="mt-6 h-28 rounded-md bg-bone/5" />
        <div className="h-64 rounded-md bg-bone/5" />
      </div>
    </div>
  );
}
