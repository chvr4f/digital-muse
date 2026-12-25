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
    <nav aria-label="Back room" className="flex items-center gap-6">
      {PLACES.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname.startsWith(href) ? "page" : undefined}
          className="nav-link text-[0.625rem] uppercase tracking-[0.3em] text-bone/60 transition-colors hover:text-bone aria-[current=page]:text-gilt"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
