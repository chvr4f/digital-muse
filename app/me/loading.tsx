/** While /me loads: the header's shapes, then two quiet panels. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-10 motion-safe:animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col gap-4">
        <div className="h-2.5 w-28 rounded-full bg-gilt/20" />
        <div className="h-10 w-full max-w-sm rounded-sm bg-bone/8" />
        <div className="h-3 w-full max-w-md rounded-full bg-bone/6" />
      </div>
      <div className="h-40 rounded-sm border border-bone/10 bg-[#141210]/40" />
      <div className="h-28 rounded-sm border border-bone/10 bg-[#141210]/40" />
    </div>
  );
}
