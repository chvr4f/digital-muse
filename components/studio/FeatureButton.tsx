"use client";

import type { ReactNode } from "react";
import { STUDIO_FEATURES, planIncludes, type PlanSlug, type StudioFeature } from "@/lib/plans";
import { useUpgrade } from "./Upgrade";

/** Anything that opens the upgrade note for one of the paid features. */
export default function FeatureButton({
  feature,
  plan,
  className,
  children,
}: {
  feature: StudioFeature["id"];
  plan: PlanSlug;
  className?: string;
  children: ReactNode;
}) {
  const upgrade = useUpgrade();
  const f = STUDIO_FEATURES.find((x) => x.id === feature)!;
  return (
    <button
      type="button"
      onClick={() => upgrade({ title: f.name, blurb: f.blurb, plan: f.plan, included: planIncludes(plan, f.plan) })}
      aria-haspopup="dialog"
      className={className}
    >
      {children}
    </button>
  );
}
