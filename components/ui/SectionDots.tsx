"use client";

import { useEffect, useState } from "react";
import SectionLink from "./SectionLink";
import { SECTIONS, nearestSection } from "@/lib/sections";

/**
 * Fixed progress rail on the right: one dot per section, the current one in
 * gold. Each dot leads to its section; its name shows on hover or focus.
 * Hidden below the md breakpoint, where the menu has the same links.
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
    <nav
      aria-label="Sections"
      className="pointer-events-none fixed inset-y-0 right-3 z-30 hidden items-center md:flex lg:right-6"
    >
      <ol className="pointer-events-auto flex flex-col items-end">
        {SECTIONS.map((section, i) => {
          const current = i === active;
          return (
            <li key={section.id}>
              <SectionLink
                section={section.id}
                aria-current={current ? "true" : undefined}
                className="group relative flex h-7 w-7 items-center justify-center outline-none"
              >
                {/* out of the link's box and click-through, so the hidden names don't cover the paintings behind */}
                <span className="pointer-events-none absolute right-full whitespace-nowrap rounded-sm bg-ink/90 px-2.5 py-1 text-note text-bone opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {section.label}
                </span>
                <span
                  className={`block rounded-full transition-all duration-500 group-focus-visible:ring-2 group-focus-visible:ring-gilt group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-ink ${
                    current
                      ? "h-2.5 w-2.5 bg-gilt shadow-[0_0_12px_rgba(198,154,104,0.6)]"
                      : "h-1.5 w-1.5 bg-bone/60 group-hover:bg-bone"
                  }`}
                />
              </SectionLink>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
