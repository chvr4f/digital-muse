"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MenuDrawer, { MenuButton, type MenuItem } from "./MenuDrawer";
import SectionLink from "./SectionLink";
import { headerLink, headerPill } from "./headerStyles";
import { useMemberHome } from "./useMemberHome";
import type { SectionId } from "@/lib/sections";
import { DEMO_PATH } from "@/lib/demo";
import { signupHref } from "@/lib/plans";

/** Each link says what it opens, in the order the page does. */
const LINKS: { label: string; section: SectionId }[] = [
  { label: "Exhibitions", section: "exhibitions" },
  { label: "The curator", section: "curator" },
  { label: "The store", section: "store" },
  { label: "Pricing", section: "membership" },
];

const MENU: MenuItem[] = [
  { label: "Walk the demo", href: DEMO_PATH },
  { label: "Now showing", href: "/museums" },
  ...LINKS,
  { label: "Help", href: "/help" },
  { label: "Contact", href: "/contact" },
];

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
          <Link href={DEMO_PATH} className={headerLink}>
            Demo
          </Link>
          {LINKS.map((item) => (
            <SectionLink key={item.section} section={item.section} className={headerLink}>
              {item.label}
            </SectionLink>
          ))}
        </nav>

        <div className="flex items-center gap-3 md:gap-7">
          {home ? (
            <Link href={home.href} className={headerPill}>
              {home.label}
            </Link>
          ) : (
            <>
              <Link href="/login" className={`${headerLink} max-lg:hidden`}>
                Sign in
              </Link>
              <Link href={signupHref("resident")} className={headerPill}>
                Start free
              </Link>
            </>
          )}
          <MenuButton onClick={() => setMenuOpen(true)} />
        </div>
      </div>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} items={MENU} home={home} />
    </header>
  );
}
