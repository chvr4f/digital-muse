"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import SectionLink from "./SectionLink";
import type { SectionId } from "@/lib/sections";
import { signupHref } from "@/lib/plans";

const LINKS: { label: string; section: SectionId }[] = [
  { label: "Exhibitions", section: "exhibitions" },
  { label: "Artists", section: "work" },
  { label: "Collections", section: "curator" },
  { label: "Pricing", section: "membership" },
  { label: "About", section: "space" },
];

export default function Nav() {
  return (
    <motion.header
      initial={{ opacity: 0, y: -18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 2.6, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-0 z-40 flex h-(--header-h) items-center justify-between px-6 md:px-12"
    >
      <SectionLink section="welcome" className="font-display text-2xl tracking-[0.32em] text-bone">
        MUSE
      </SectionLink>

      <nav className="hidden items-center gap-9 lg:flex">
        {LINKS.map((link) => (
          <SectionLink
            key={link.label}
            section={link.section}
            className="nav-link text-[0.6875rem] uppercase tracking-[0.28em] text-bone/70 transition-colors duration-300 hover:text-bone"
          >
            {link.label}
          </SectionLink>
        ))}
      </nav>

      <div className="flex items-center gap-4 md:gap-7">
        <Link
          href="/login"
          className="nav-link text-[0.6875rem] uppercase tracking-[0.28em] text-bone/70 transition-colors duration-300 hover:text-bone"
        >
          Login
        </Link>
        <Link
          href={signupHref("resident")}
          className="rounded-full border border-gilt/50 px-5 py-2.5 text-[0.6875rem] uppercase tracking-[0.28em] text-gilt transition-all duration-500 hover:border-gilt hover:bg-gilt/10 hover:shadow-[0_0_24px_-6px_rgba(201,169,110,0.5)]"
        >
          Start Free
        </Link>
      </div>
    </motion.header>
  );
}
