"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { BILLINGS, PLANS, signupHref, type Billing, type Plan, type PlanSlug } from "@/lib/plans";
import PlanFeatureName from "./PlanFeatureName";

const EASE = [0.65, 0, 0.35, 1] as const;

/**
 * The membership room's billing switch and plans. From md up, three columns. On
 * phones the three are stacked with every price in view, one opened at a time to
 * show what it holds (the panel is one screen tall, so they can't all be open).
 */
export default function Pricing() {
  const [billing, setBilling] = useState<Billing>("monthly");
  const [opened, setOpened] = useState<PlanSlug>("resident");

  return (
    // reduced motion: prices cross-fade without moving
    <MotionConfig reducedMotion="user">
      <div data-rv className="pointer-events-auto mb-4 flex justify-center md:mb-8 md:short:mb-4">
        <BillingToggle billing={billing} onChange={setBilling} />
      </div>

      <ul className="pointer-events-auto flex flex-col gap-2 md:grid md:grid-cols-3 md:gap-5">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.slug}
            plan={plan}
            billing={billing}
            open={opened === plan.slug}
            onOpen={() => setOpened(plan.slug)}
          />
        ))}
      </ul>

      <p data-rv className="mx-auto mt-4 max-w-2xl text-balance text-center text-[0.8125rem] leading-snug text-bone/90 md:mt-6 md:text-sm md:short:mt-3">
        Paid plans open soon. Choose one now and you start free on Resident; we&rsquo;ll keep your choice.
      </p>
    </MotionConfig>
  );
}

function PlanCard({ plan, billing, open, onOpen }: { plan: Plan; billing: Billing; open: boolean; onOpen: () => void }) {
  const price = plan.price[billing];
  const bodyId = `plan-${plan.slug}`;
  return (
    <li
      data-rv
      className={`flex flex-col rounded-sm border bg-[#0e0e10]/95 px-5 py-3.5 md:p-7 md:short:p-5 ${
        plan.featured ? "border-gilt shadow-[0_0_60px_-20px_rgba(201,169,110,0.45)]" : "border-bone/20"
      }`}
    >
      {/* phones: the whole line opens the plan */}
      <h3 className="md:hidden">
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          aria-controls={bodyId}
          className="flex w-full items-baseline justify-between gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt"
        >
          <span className="flex items-baseline gap-2.5">
            <span className={`font-display text-2xl ${plan.featured ? "text-[#d9ba8c]" : "text-bone"}`}>{plan.tier}</span>
            {plan.featured ? <span className="whitespace-nowrap text-xs text-bone/80">For artists</span> : null}
          </span>
          <span className="whitespace-nowrap text-sm text-bone/85">
            <span className="font-display text-2xl text-bone lining-nums">{price.amount}</span> {price.cadence}
          </span>
        </button>
      </h3>

      <div className="hidden md:block">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className={`font-display text-2xl ${plan.featured ? "text-[#d9ba8c]" : "text-bone"}`}>{plan.tier}</h3>
          {plan.featured ? (
            <span className="whitespace-nowrap rounded-full border border-gilt/60 px-2.5 py-1 text-xs leading-none text-[#d9ba8c]">
              For working artists
            </span>
          ) : null}
        </div>
        <p aria-live="polite" className="mt-3 md:short:mt-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={price.amount}
              className="inline-block"
              initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <span className="font-display text-5xl text-bone lining-nums">{price.amount}</span>
              <span className="ml-2 text-sm text-bone/85">{price.cadence}</span>
            </motion.span>
          </AnimatePresence>
        </p>
      </div>

      <div id={bodyId} className={`${open ? "flex" : "hidden"} flex-1 flex-col md:flex`}>
        <p className="mt-3 hidden text-[0.9375rem] leading-relaxed text-bone/85 md:block lg:min-h-18 lg:short:mt-2 md:low:hidden">{plan.copy}</p>
        <ul className="mt-3 space-y-1.5 border-t border-bone/15 pt-3 md:mt-5 md:space-y-2 md:pt-5 md:short:mt-4 md:short:pt-4">
          {plan.features.map((feature) => (
            <li key={feature.name} className="flex items-baseline gap-3 text-[0.9375rem] text-bone/90">
              <span aria-hidden className="text-[0.5rem] text-gilt">
                ◆
              </span>
              <PlanFeatureName feature={feature} />
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4 md:pt-7 md:short:pt-5">
          <Link
            href={signupHref(plan.slug, billing)}
            className={`block rounded-full py-3 text-center text-[0.8125rem] uppercase tracking-[0.16em] transition-all duration-500 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt ${
              plan.featured
                ? "bg-linear-to-r from-[#ddc294] to-[#b9945c] text-[#0c0b09] hover:brightness-110"
                : "border border-bone/40 text-bone hover:border-gilt hover:text-[#d9ba8c]"
            }`}
          >
            {plan.cta}
          </Link>
        </div>
      </div>
    </li>
  );
}

/** Monthly / Yearly pill: a gilt thumb slides under the chosen side. The saving is part of Yearly itself. */
function BillingToggle({ billing, onChange }: { billing: Billing; onChange: (billing: Billing) => void }) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="flex rounded-full border border-bone/30 bg-[#0e0e10]/95 p-1"
    >
      {BILLINGS.map((option) => {
        const active = billing === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`relative isolate rounded-full px-5 py-2 text-sm transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt ${
              active ? "font-medium text-[#0c0b09]" : "text-bone/85 hover:text-bone"
            }`}
          >
            {active ? (
              <motion.span
                layoutId="billing-thumb"
                aria-hidden
                className="absolute inset-0 -z-10 rounded-full bg-linear-to-r from-[#ddc294] to-[#b9945c]"
                transition={{ duration: 0.45, ease: EASE }}
              />
            ) : null}
            {option === "monthly" ? "Monthly" : "Yearly, 2 months free"}
          </button>
        );
      })}
    </div>
  );
}
