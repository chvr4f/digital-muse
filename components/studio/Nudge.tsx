"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { dismissNudge } from "@/app/studio/actions";
import type { Nudge as NudgeId } from "@/lib/nudges";
import { CloseButton } from "@/components/ui/Dialog";

/** A suggestion on Studio home, with a way to act on it and a way to put it away. */
export default function Nudge({
  id,
  label,
  href,
  cta,
  children,
}: {
  id: NudgeId;
  label: string;
  href: string;
  cta: string;
  children: ReactNode;
}) {
  const [hidden, setHidden] = useState(false);
  const [, startTransition] = useTransition();
  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    startTransition(async () => {
      const result = await dismissNudge(id);
      if (!result.ok) setHidden(false);
    });
  };

  return (
    <section
      aria-label={label}
      className="flex flex-col gap-4 rounded-sm border border-gilt/25 bg-[#141210]/60 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:gap-6 md:px-7"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[0.5625rem] uppercase tracking-[0.35em] text-gilt">{label}</span>
        <p className="text-sm font-light leading-relaxed text-bone/70">{children}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Link href={href} className="btn-ghost btn-compact">
          {cta}
        </Link>
        <CloseButton onClick={dismiss} label={`Dismiss: ${label}`} />
      </div>
    </section>
  );
}
