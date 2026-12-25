"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MemberHome } from "@/lib/memberHome";
import { DEMO_PATH } from "@/lib/demo";
import { signupHref } from "@/lib/plans";
import MenuDrawer, { MenuButton } from "./MenuDrawer";
import { headerLink, headerPill } from "./headerStyles";
import { useMemberHome } from "./useMemberHome";

const LINKS = [
  { label: "Demo", href: DEMO_PATH },
  { label: "Now showing", href: "/museums" },
  { label: "Pricing", href: "/pricing" },
  { label: "Help", href: "/help" },
];
const MENU = [...LINKS, { label: "Contact", href: "/contact" }];

/**
 * The header of every page outside the 3D walk: the same bar, links and buttons as the landing
 * page's own (Nav), so nobody has to go back to the start to get anywhere.
 */
export default function SiteHeader({
  home: known,
  children,
}: {
  /** The member's own pages, when the page already knows them; otherwise the header asks. */
  home?: MemberHome | null;
  /** More on the right (signing out). On small screens it waits at the foot of the menu. */
  children?: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const asked = useMemberHome(known === undefined);
  const home = known ?? asked;

  return (
    <header className="sticky top-0 z-40 border-b border-bone/10 bg-ink/95">
      <a
        href="#content"
        className="btn-primary btn-compact absolute left-3 top-3 z-10 not-focus:sr-only focus:outline-2 focus:outline-offset-2 focus:outline-gilt"
      >
        Skip to the page
      </a>
      <div className="flex h-(--header-h) items-center justify-between gap-4 px-5 md:px-10 xl:px-12">
        <Link href="/" aria-label="Muse, the front door" className="nav-link font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex xl:gap-9">
          {LINKS.map(({ label, href }) => {
            const here = pathname === href || (href === "/museums" && pathname.startsWith("/museums/"));
            return (
              <Link key={href} href={href} aria-current={here ? "page" : undefined} className={headerLink}>
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 md:gap-7">
          {home ? (
            home.href === pathname ? null : (
              <Link href={home.href} className={headerPill}>
                {home.label}
              </Link>
            )
          ) : (
            <>
              {pathname === "/login" ? null : (
                <Link href="/login" className={`${headerLink} max-lg:hidden`}>
                  Sign in
                </Link>
              )}
              {pathname === "/signup" ? null : (
                <Link href={signupHref("resident")} className={headerPill}>
                  Start free
                </Link>
              )}
            </>
          )}
          {children ? <div className="hidden lg:block">{children}</div> : null}
          <MenuButton onClick={() => setMenuOpen(true)} />
        </div>
      </div>
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} items={MENU} home={home} current={pathname}>
        {children}
      </MenuDrawer>
    </header>
  );
}
