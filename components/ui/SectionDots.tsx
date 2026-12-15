"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import SectionLink from "./SectionLink";
import { SECTIONS, nearestSection } from "@/lib/sections";

/**
 * Fixed progress rail on the right: one dot per section, the current one in
 * gold. Each dot flies to its section; its name shows on hover or focus.
 * Hidden below the md breakpoint.
 */
export default function SectionDots() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const update = () => setActive(nearestSection(window.scrollY)?.index ?? 0);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <motion.nav
      aria-label="Sections"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 2.8, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-y-0 right-4 z-30 hidden items-center md:flex lg:right-7"
    >
      <ol className="pointer-events-auto flex flex-col items-end">
        {SECTIONS.map((section, i) => {
          const current = i === active;
          return (
            <li key={section.id}>
              <SectionLink
                section={section.id}
                aria-current={current ? "true" : undefined}
                className="group relative flex items-center py-1.5 pl-3 outline-none"
              >
                {/* out of the link's box and click-through, so the hidden names don't cover the paintings behind */}
                <span className="pointer-events-none absolute right-full whitespace-nowrap text-[0.5625rem] uppercase tracking-[0.35em] text-bone/70 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {section.label}
                </span>
                <span className="flex h-2.5 w-2.5 items-center justify-center">
                  <span
                    className={`block rounded-full transition-all duration-500 group-focus-visible:ring-1 group-focus-visible:ring-gilt group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-ink ${
                      current
                        ? "h-2.5 w-2.5 bg-gilt shadow-[0_0_12px_rgba(189,145,96,0.6)]"
                        : "h-1.5 w-1.5 bg-bone/30 group-hover:bg-bone/70"
                    }`}
                  />
                </span>
              </SectionLink>
            </li>
          );
        })}
      </ol>
    </motion.nav>
  );
}
