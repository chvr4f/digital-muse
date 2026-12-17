/** While /me loads: the header's shapes, the museum card, then the notifications, follows and admires. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-10 motion-safe:animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-4">
        <div className="h-2.5 w-28 rounded-full bg-gilt/20" />
        <div className="h-10 w-full max-w-sm rounded-sm bg-bone/8" />
        <div className="h-3 w-full max-w-md rounded-full bg-bone/6" />
      </div>
      <div className="h-32 rounded-sm border border-gilt/15 bg-[#141210]/40" />
      {[0, 1, 2].map((panel) => (
        <div key={panel} className="flex flex-col gap-6 rounded-sm border border-bone/10 bg-[#141210]/40 p-6 md:p-8">
          <div className="h-6 w-40 rounded-sm bg-bone/8" />
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-3">
              <span className="h-8 w-8 shrink-0 rounded-full border border-gilt/20" />
              <span className="flex flex-1 flex-col gap-2">
                <span className="h-2.5 w-3/5 rounded-full bg-bone/10" />
                <span className="h-2 w-1/5 rounded-full bg-bone/6" />
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
