import type { ImgHTMLAttributes, ReactNode } from "react";

export const STEPS = ["Name", "Upload", "Details", "Room", "Hang", "Walk", "Open"] as const;
export const STEP_COUNT = STEPS.length;

/** Shown when the plan's artwork limit is reached. */
export const LIMIT_MESSAGE = "Your Resident museum holds 20 pieces.";

/** The label, headline and lede that open each step. */
export function StepHeader({
  step,
  title,
  lede,
  align = "center",
}: {
  step: number;
  title: ReactNode;
  lede?: ReactNode;
  align?: "center" | "left";
}) {
  const centered = align === "center";
  return (
    <header className={`flex flex-col ${centered ? "items-center text-center" : "items-start text-left"}`}>
      <p className="museum-label mb-5">
        Step {step} of {STEP_COUNT} · {STEPS[step - 1]}
      </p>
      <h1 className="headline text-bone" style={{ fontSize: "clamp(2.1rem, 4.6vw, 3.8rem)" }}>
        {title}
      </h1>
      <div className={`gilt-rule my-7 w-24 ${centered ? "mx-auto" : ""}`} />
      {lede ? (
        <p className="max-w-xl text-sm font-light leading-relaxed text-bone/60 md:text-base">{lede}</p>
      ) : null}
    </header>
  );
}

/** Back and continue, at the foot of a step. */
export function StepActions({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mt-12 flex flex-col items-center gap-4">
      {note}
      <div className="flex flex-col-reverse items-center gap-4 sm:flex-row">{children}</div>
    </div>
  );
}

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
