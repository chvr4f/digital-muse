import type { ReactNode } from "react";

/** A whole screen with one thing to say: a page that isn't there, a museum that's closed, something that broke. */
export default function QuietPage({
  label = "Muse",
  title,
  children,
  actions,
  inside = false,
}: {
  label?: string;
  title: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  /** Part of a page that already has its frame and <main>. */
  inside?: boolean;
}) {
  const Frame = inside ? "div" : "main";
  return (
    <Frame
      className={`flex flex-col items-center justify-center gap-6 px-6 py-16 text-center ${
        inside ? "min-h-[60vh]" : "skylight min-h-dvh bg-ink"
      }`}
    >
      <p className="museum-label">{label}</p>
      <h1 className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 5vw, 3.6rem)" }}>
        {title}
      </h1>
      <div className="max-w-md text-[0.9375rem] font-light leading-relaxed text-bone/70">{children}</div>
      <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row">{actions}</div>
    </Frame>
  );
}
