/**
 * A work shown whole, hung on a dark lit wall: never cropped to fit a box, the way it hangs in the
 * museum. Fills its parent, which sets the shape of the wall.
 */
export default function OnWall({ src, eager = false }: { src: string | null; eager?: boolean }) {
  return (
    <span
      aria-hidden
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#1a1715,#26211c_55%,#1d1915_86%,#0d0c0b_86.3%,#171411)]"
    >
      <span className="absolute inset-x-[8%] -top-[12%] h-[95%] bg-[radial-gradient(closest-side,rgb(255_224_176/0.22),transparent)] transition-opacity duration-500 group-hover:opacity-100 motion-safe:opacity-75" />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="relative mb-[7%] max-h-[66%] max-w-[72%] shadow-[0_0_0_3px_#5a4630,0_0_0_3.5px_rgb(0_0_0/0.4),0_16px_28px_-6px_rgb(0_0_0/0.75)] transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none"
        />
      ) : (
        <span className="relative mb-[7%] h-[46%] w-[30%] border-[3px] border-dashed border-[#5a4630]" />
      )}
    </span>
  );
}
