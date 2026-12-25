import type { ReactNode } from "react";
import SiteHeader from "./SiteHeader";

/**
 * A page with one thing to say: a page that isn't there, a museum that's closed, something that broke.
 * The words hang in a frame on an empty wall, under a picture lamp (off, when something broke).
 */
export default function QuietPage({
  title,
  children,
  actions,
  lit = true,
  inside = false,
}: {
  title: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  lit?: boolean;
  /** Part of a page that already has its header and <main>. */
  inside?: boolean;
}) {
  const wall = (
    <>
      {/* the wall, and the floor it stands on */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#121010,#1f1b17_62%,#1a1613_80%,#0b0a09_80.2%,#131110)]"
      />
      <div className="relative w-full max-w-[34rem]">
        <div
          aria-hidden
          className={`pointer-events-none absolute -inset-x-[22%] -top-[46%] bottom-[-24%] ${
            lit ? "bg-[radial-gradient(closest-side,rgb(255_222_170/0.2),rgb(255_222_170/0.07)_55%,transparent)]" : ""
          }`}
        />
        {/* the lamp */}
        <div aria-hidden className="relative mx-auto mb-5 flex w-28 flex-col items-center">
          <span
            className={`h-1.5 w-full rounded-full ${
              lit ? "bg-[#f3d9a8] shadow-[0_6px_26px_4px_rgb(255_215_150/0.45)]" : "bg-[#3a3128]"
            }`}
          />
        </div>
        <div
          className={`relative border-[10px] px-6 py-12 text-center shadow-[inset_0_0_0_1px_rgb(0_0_0/0.6),inset_0_14px_40px_rgb(0_0_0/0.55),0_30px_50px_-18px_rgb(0_0_0/0.8)] sm:px-12 sm:py-16 ${
            lit ? "border-[#6d5333] bg-[#15120f]" : "border-[#40331f] bg-[#100e0c]"
          }`}
        >
          <h1 className="headline text-bone" style={{ fontSize: "clamp(2.1rem, 5vw, 3.1rem)" }}>
            {title}
          </h1>
          <div className="mx-auto mt-5 max-w-sm text-copy leading-relaxed text-ash">{children}</div>
        </div>
        <div className="relative mt-9 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">{actions}</div>
      </div>
    </>
  );
  if (inside) {
    return <div className="relative isolate flex min-h-[70vh] items-center justify-center overflow-hidden rounded-md px-5 py-14">{wall}</div>;
  }
  return (
    <div className="flex min-h-dvh flex-col bg-ink">
      <SiteHeader />
      <main id="content" tabIndex={-1} className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-5 py-14 outline-none">
        {wall}
      </main>
    </div>
  );
}
