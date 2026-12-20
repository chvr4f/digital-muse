"use client";

import type { ComponentProps, MouseEvent } from "react";
import { scrollToSection, type SectionId } from "@/lib/sections";

/**
 * A link to one of the landing page's sections. A plain click goes there through
 * Lenis; modified clicks (new tab, etc.) keep the native `#id` link. From the
 * keyboard, focus lands on the section's heading, so Tab carries on from there.
 */
export default function SectionLink({
  section,
  onClick,
  ...rest
}: Omit<ComponentProps<"a">, "href"> & { section: SectionId }) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const keyboard = e.detail === 0;
    if (!scrollToSection(section, { immediate: keyboard })) return;
    e.preventDefault();
    // after a menu holding this link has closed and handed focus back
    if (keyboard) window.setTimeout(() => document.getElementById(`${section}-heading`)?.focus({ preventScroll: true }), 50);
  };
  return <a {...rest} href={`#${section}`} onClick={handleClick} />;
}
