/** While the queue loads: the header, the two tabs, then three report rows. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-10 motion-safe:animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-4">
        <div className="h-2.5 w-28 rounded-full bg-gilt/20" />
        <div className="h-10 w-full max-w-60 rounded-sm bg-bone/8" />
        <div className="h-3 w-full max-w-md rounded-full bg-bone/6" />
      </div>
      <div className="flex gap-8 border-b border-bone/10 pb-2">
        <div className="h-2.5 w-12 rounded-full bg-gilt/20" />
        <div className="h-2.5 w-20 rounded-full bg-bone/8" />
      </div>
      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex gap-5 rounded-sm border border-bone/10 bg-[#141210]/40 p-5 md:p-6">
            <span className="h-20 w-20 shrink-0 rounded-sm bg-bone/6" />
            <span className="flex flex-1 flex-col gap-3">
              <span className="h-2 w-40 rounded-full bg-gilt/15" />
              <span className="h-6 w-3/5 rounded-sm bg-bone/8" />
              <span className="h-2.5 w-4/5 rounded-full bg-bone/6" />
              <span className="mt-2 h-8 w-48 rounded-sm bg-bone/6" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
