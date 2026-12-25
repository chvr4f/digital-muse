"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PLACES = [
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/letters", label: "Letters" },
];

/** Between the back room's pages. */
export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Back room" className="flex flex-wrap items-center gap-1.5">
      {PLACES.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname.startsWith(href) ? "page" : undefined}
          className="flex min-h-11 items-center rounded-full bg-bone/6 px-4 text-ui font-medium text-ash transition-colors hover:bg-bone/11 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt aria-[current=page]:bg-bone aria-[current=page]:text-ink lg:min-h-9"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
