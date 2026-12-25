"use client";

import { useEffect, useState } from "react";

export type NavSection = { id: string; label: string };

/**
 * The sections of a long page, with the one being read marked: a list that stays beside the text on
 * wide screens, a row to swipe through above it on narrow ones. Plain links, so they work before
 * (and without) JavaScript.
 */
export default function SectionNav({ sections, label = "On this page", className = "" }: { sections: NavSection[]; label?: string; className?: string }) {
  const [current, setCurrent] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      // the last section whose top has passed a third of the way down; at the very end, the last one
      const line = window.innerHeight / 3;
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = sections.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < line);
      setCurrent((end ? sections.at(-1) : (passed.at(-1) ?? sections[0]))?.id);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    <nav aria-label={label} className={`min-w-0 lg:sticky lg:top-[calc(var(--header-h)+0.5rem)] lg:self-start ${className}`}>
      <ul className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-0.5 lg:px-0">
        {sections.map(({ id, label }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              className={`flex min-h-11 items-center rounded-full px-4 text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt lg:min-h-9 lg:rounded-md lg:px-3 ${
                current === id ? "bg-bone/9 text-bone" : "text-ash hover:bg-bone/5 hover:text-bone max-lg:bg-bone/4"
              }`}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
