import type { ImgHTMLAttributes, ReactNode } from "react";

export const STEPS = ["Name", "Upload", "Details", "Room", "Hang", "Walk", "Open"] as const;
export const STEP_COUNT = STEPS.length;

/** Shown when the plan's artwork limit is reached. */
export const LIMIT_MESSAGE = "Your Resident museum holds 20 pieces.";

/** The headline and lede that open each step (which step it is stands in the header). */
export function StepHeader({ title, lede }: { title: ReactNode; lede?: ReactNode }) {
  return (
    <header>
      <h1 className="headline text-bone" style={{ fontSize: "clamp(2.4rem, 4.8vw, 3.75rem)" }}>
        {title}
      </h1>
      {lede ? <p className="mt-4 max-w-2xl text-base leading-relaxed text-ash md:text-lg">{lede}</p> : null}
    </header>
  );
}

/** Back and continue: a bar at the foot of the window, so a long step never hides the way on. */
export function StepActions({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="sticky bottom-0 isolate z-30 mt-auto flex flex-col gap-3 py-3.5 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-t before:border-bone/10 before:bg-ink/95">
      {note}
      <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>
    </div>
  );
}

/** The way back stays on the left of the bar. */
export const backButton = "btn-ghost mr-auto";

/** Uploaded images are already resized, so they're shown as they are (no image optimiser). */
export function Thumb({ alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={alt} loading="lazy" decoding="async" draggable={false} {...props} />;
}

/** A thin gold progress line. */
export function ProgressLine({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-0.5 overflow-hidden rounded-full bg-bone/10 ${className}`}>
      <div className="h-full bg-gilt transition-[width] duration-300" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}
