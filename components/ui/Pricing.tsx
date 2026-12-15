"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { BILLINGS, PLANS, signupHref, type Billing } from "@/lib/plans";

const EASE = [0.65, 0, 0.35, 1] as const;

/** The membership room's billing switch and plan cards. */
export default function Pricing() {
  const [billing, setBilling] = useState<Billing>("monthly");

  return (
    // reduced motion: prices cross-fade without moving
    <MotionConfig reducedMotion="user">
      <div data-rv className="pointer-events-auto mb-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 md:mb-10 md:short:mb-4">
        <BillingToggle billing={billing} onChange={setBilling} />
        {/* backed like the toggle so the gilt text holds up over the bright rooms behind */}
        <span className="rounded-full border border-gilt/25 bg-[#0e0e10]/60 px-4 py-2 text-[0.625rem] uppercase tracking-[0.28em] text-gilt backdrop-blur-md">
          Yearly — 2 months free
        </span>
      </div>

      {/* phones: one card at a time, swipe sideways (the next card peeks in); md+: three columns */}
      <div className="pointer-events-auto -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 [scrollbar-width:none] md:pointer-events-none md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {PLANS.map((p) => {
          const price = p.price[billing];
          return (
            <div
              key={p.tier}
              data-rv
              className={`pointer-events-auto w-[80%] shrink-0 snap-center rounded-sm border p-5 backdrop-blur-md transition-colors duration-500 md:w-auto md:p-9 md:short:p-7 ${
                p.featured
                  ? "border-gilt/60 bg-[#141210]/70 shadow-[0_0_60px_-20px_rgba(201,169,110,0.35)]"
                  : "border-bone/10 bg-[#0e0e10]/60 hover:border-bone/25"
              }`}
            >
              <p className={`text-[0.625rem] uppercase tracking-[0.35em] ${p.featured ? "text-gilt" : "text-bone/50"}`}>
                {p.tier}
              </p>
              <p
                aria-live="polite"
                className="font-display mt-3 text-4xl font-light text-bone md:mt-5 md:text-5xl md:short:mt-4"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={price.amount}
                    className="inline-block"
                    initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -10, filter: "blur(6px)" }}
                    transition={{ duration: 0.28, ease: EASE }}
                  >
                    {price.amount}
                    <span className="ml-2 align-middle text-xs tracking-widest text-bone/40">{price.cadence}</span>
                  </motion.span>
                </AnimatePresence>
              </p>
              <p className="mt-3 text-[0.8125rem] font-light leading-relaxed text-bone/55 md:mt-4 md:min-h-14">{p.copy}</p>
              <ul className="mt-6 hidden space-y-2.5 border-t border-bone/10 pt-6 md:block short:mt-5 short:pt-5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-baseline gap-3 text-[0.8125rem] font-light text-bone/70">
                    <span className="text-[0.5rem] text-gilt">◆</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={signupHref(p.slug, billing)}
                className={`mt-5 block rounded-full py-3 text-center text-[0.6875rem] uppercase tracking-[0.28em] transition-all duration-500 md:mt-8 md:short:mt-6 ${
                  p.featured
                    ? "bg-linear-to-r from-[#ddc294] to-[#b9945c] text-[#0c0b09] hover:brightness-110"
                    : "border border-bone/20 text-bone/80 hover:border-gilt/60 hover:text-gilt"
                }`}
              >
                {p.cta}
              </Link>
            </div>
          );
        })}
      </div>
    </MotionConfig>
  );
}

/** Monthly / Yearly pill: a gilt thumb slides under the chosen side. */
function BillingToggle({ billing, onChange }: { billing: Billing; onChange: (billing: Billing) => void }) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="relative grid grid-cols-2 rounded-full border border-bone/15 bg-[#0e0e10]/60 p-1 backdrop-blur-md"
    >
      <span
        aria-hidden
        className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-linear-to-r from-[#ddc294] to-[#b9945c] transition-transform duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none ${
          billing === "yearly" ? "translate-x-full" : ""
        }`}
      />
      {BILLINGS.map((option) => {
        const active = billing === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`relative rounded-full px-5 py-2 text-[0.625rem] uppercase tracking-[0.28em] transition-colors duration-500 ${
              active ? "text-[#0c0b09]" : "text-bone/60 hover:text-bone"
            }`}
          >
            {option === "monthly" ? "Monthly" : "Yearly"}
          </button>
        );
      })}
    </div>
  );
}
