import type { PlanFeature } from "@/lib/plans";

/** A plan's feature, tagged when it's promised but not built yet. */
export default function PlanFeatureName({ feature }: { feature: PlanFeature }) {
  if (!feature.soon) return <span>{feature.name}</span>;
  return (
    <span>
      {feature.name}
      {/* a space before the tag for screen readers: "Custom domain, coming soon" */}
      <span className="sr-only">, coming soon</span>
      <span
        aria-hidden
        className="ml-1.5 inline-block whitespace-nowrap rounded-full bg-bone/10 px-1.5 py-0.5 align-middle text-[0.75rem] font-medium leading-tight text-ash"
      >
        Soon
      </span>
    </span>
  );
}
