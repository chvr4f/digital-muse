"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { findPlan, type PlanSlug } from "@/lib/plans";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import PlanFeatureName from "@/components/ui/PlanFeatureName";
import { Badge } from "./ui";

/** Why the upgrade note opened: a locked feature, or a limit that was reached. */
export type UpgradeReason = { title: string; blurb: string; plan: PlanSlug; included?: boolean };

const UpgradeContext = createContext<(reason: UpgradeReason) => void>(() => {});

/** Opens the upgrade note from anywhere in the studio. */
export function useUpgrade() {
  return useContext(UpgradeContext);
}

export function UpgradeProvider({ children, requested }: { children: ReactNode; requested: PlanSlug | null }) {
  const [reason, setReason] = useState<UpgradeReason | null>(null);
  const open = useCallback((r: UpgradeReason) => setReason(r), []);
  const close = useCallback(() => setReason(null), []);
  const plan = reason ? findPlan(reason.plan) : undefined;

  return (
    <UpgradeContext.Provider value={open}>
      {children}
      <Dialog open={reason !== null} onClose={close} title={reason?.title ?? "Upgrade"}>
        {reason && plan ? (
          <div className="flex flex-col gap-6 p-7 md:p-9">
            <div className="flex items-start justify-between gap-6">
              <div className="flex flex-col gap-3">
                <Badge className="self-start">{reason.included ? "On its way" : `${plan.tier} plan`}</Badge>
                <h2 className="font-display text-3xl font-light text-bone">{reason.title}</h2>
              </div>
              <CloseButton onClick={close} />
            </div>
            <p className="text-sm font-light leading-relaxed text-bone/65">{reason.blurb}</p>
            {reason.included ? (
              <p className="text-sm font-light leading-relaxed text-bone/65">
                It&apos;s part of your plan and opens here as soon as it&apos;s ready.
              </p>
            ) : (
              <>
                <div className="flex items-baseline gap-3 border-t border-bone/10 pt-6">
                  <span className="font-display text-4xl font-light text-bone">{plan.price.monthly.amount}</span>
                  <span className="text-xs font-light text-bone/50">{plan.price.monthly.cadence}</span>
                </div>
                <ul className="flex flex-col gap-2">
                  {plan.features.map((f) => (
                    <li key={f.name} className="flex items-center gap-3 text-sm font-light text-bone/70">
                      <span aria-hidden className="h-px w-4 bg-gilt/70" />
                      <PlanFeatureName feature={f} />
                    </li>
                  ))}
                </ul>
                {requested === reason.plan ? (
                  <p className="text-xs font-light text-bone/45">
                    You chose {plan.tier} when you joined. Billing opens soon; until then the plans page has the details.
                  </p>
                ) : null}
              </>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {reason.included ? (
                <button type="button" onClick={close} className="btn-primary">
                  Good to know
                </button>
              ) : (
                <>
                  <Link href="/pricing" className="btn-primary" onClick={close}>
                    {plan.cta}
                  </Link>
                  <button type="button" onClick={close} className="btn-ghost">
                    Not now
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>
    </UpgradeContext.Provider>
  );
}
