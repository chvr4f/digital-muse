"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Dialog, { CloseButton } from "./Dialog";
import SectionLink from "./SectionLink";
import { useMemberHome } from "./useMemberHome";
import type { SectionId } from "@/lib/sections";
import { DEMO_PATH } from "@/lib/demo";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";

/** Each link says what it opens, in the order the page does. */
const LINKS: { label: string; section: SectionId }[] = [
  { label: "Exhibitions", section: "exhibitions" },
  { label: "The Curator", section: "curator" },
  { label: "The Store", section: "store" },
  { label: "Pricing", section: "membership" },
];

const link =
  "nav-link whitespace-nowrap text-[0.8125rem] uppercase tracking-[0.14em] text-bone/90 transition-colors duration-300 hover:text-bone";
const pill =
  "whitespace-nowrap rounded-full border border-gilt/60 px-5 py-2.5 text-[0.8125rem] uppercase tracking-[0.14em] text-[#d9ba8c] transition-all duration-500 hover:border-gilt hover:bg-gilt/10 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt";

/** The landing page's header. A solid bar, except over the hero on large screens. */
export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const home = useMemberHome();

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > window.innerHeight * 0.3);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-500 ${
        scrolled ? "border-bone/10 bg-ink/95" : "border-bone/10 bg-ink/95 lg:border-transparent lg:bg-transparent"
      }`}
    >
      {/* over the hero, shade behind the links instead of a bar */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 hidden h-[180%] bg-linear-to-b from-ink/90 via-ink/70 to-transparent transition-opacity duration-500 lg:block ${
          scrolled ? "opacity-0" : "opacity-100"
        }`}
      />
      <div className="flex h-(--header-h) items-center justify-between gap-4 px-5 md:px-10 xl:px-12">
        <SectionLink
          section="welcome"
          aria-label="Muse, back to the start"
          className="nav-link font-display text-2xl tracking-[0.32em] text-bone"
        >
          MUSE
        </SectionLink>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex xl:gap-9">
          <Link href={DEMO_PATH} className={link}>
            Demo
          </Link>
          {LINKS.map((item) => (
            <SectionLink key={item.section} section={item.section} className={link}>
              {item.label}
            </SectionLink>
          ))}
        </nav>

        <div className="flex items-center gap-3 md:gap-7">
          {home ? (
            <Link href={home.href} className={pill}>
              {home.label}
            </Link>
          ) : (
            <>
              <Link href="/login" className={`${link} max-lg:hidden`}>
                Log in
              </Link>
              <Link href={signupHref("resident")} className={pill}>
                Start free
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            aria-label="Menu"
            className="flex h-11 w-11 items-center justify-center rounded-full text-bone transition-colors hover:text-gilt focus-visible:outline-2 focus-visible:outline-gilt lg:hidden"
          >
            <svg aria-hidden viewBox="0 0 20 14" className="h-3.5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M0 1h20M0 7h20M0 13h20" />
            </svg>
          </button>
        </div>
      </div>

      <Dialog open={menuOpen} onClose={closeMenu} title="Menu" variant="drawer" className="max-w-sm overscroll-contain">
        <div data-lenis-prevent className="flex min-h-full flex-col px-7 pb-10 pt-4">
          <div className="flex items-center justify-between">
            <span className="font-display text-2xl tracking-[0.32em] text-bone">MUSE</span>
            <CloseButton onClick={closeMenu} label="Close the menu" />
          </div>
          <nav aria-label="Menu" className="mt-8">
            <ul className="divide-y divide-bone/10 border-y border-bone/10">
              <li>
                <Link href={DEMO_PATH} className="block py-4 font-display text-2xl text-bone hover:text-gilt">
                  Walk the demo
                </Link>
              </li>
              <li>
                <Link href="/museums" className="block py-4 font-display text-2xl text-bone hover:text-gilt">
                  Now showing
                </Link>
              </li>
              {LINKS.map((item) => (
                <li key={item.section}>
                  <SectionLink
                    section={item.section}
                    onClick={closeMenu}
                    className="block py-4 font-display text-2xl text-bone hover:text-gilt"
                  >
                    {item.label}
                  </SectionLink>
                </li>
              ))}
              <li>
                <Link href="/contact" className="block py-4 font-display text-2xl text-bone hover:text-gilt">
                  Contact
                </Link>
              </li>
            </ul>
          </nav>
          <div className="mt-auto flex flex-col items-stretch gap-4 pt-10 text-center">
            {home ? (
              <Link href={home.href} className="btn-primary justify-center">
                {home.label}
              </Link>
            ) : (
              <>
                <Link href={signupHref("resident")} className="btn-primary justify-center">
                  Start free
                </Link>
                <Link href="/login" className="btn-ghost justify-center">
                  Log in
                </Link>
                <p className="text-sm text-bone/75">{FREE_TIER_LINE}</p>
              </>
            )}
          </div>
        </div>
      </Dialog>
    </header>
  );
}
