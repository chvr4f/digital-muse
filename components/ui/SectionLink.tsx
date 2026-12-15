"use client";

import type { ComponentProps, MouseEvent } from "react";
import { scrollToSection, type SectionId } from "@/lib/sections";

/**
 * A link to one of the landing page's sections. A plain click flies there
 * through Lenis; modified clicks (new tab, etc.) keep the native `#id` link.
 */
export default function SectionLink({
  section,
  onClick,
  ...rest
}: Omit<ComponentProps<"a">, "href"> & { section: SectionId }) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (scrollToSection(section)) e.preventDefault();
  };
  return <a {...rest} href={`#${section}`} onClick={handleClick} />;
}
