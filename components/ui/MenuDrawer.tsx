"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { MemberHome } from "@/lib/memberHome";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";
import type { SectionId } from "@/lib/sections";
import Dialog, { CloseButton } from "./Dialog";
import SectionLink from "./SectionLink";

/** A line of the menu: another page, or a room of the landing page. */
export type MenuItem = { label: string; href: string } | { label: string; section: SectionId };

const row =
  "flex min-h-14 items-center font-display text-2xl text-bone transition-colors hover:text-gilt aria-[current=page]:text-gilt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt";

/** The site's menu on phones and small windows: where to go, then the way in. */
export default function MenuDrawer({
  open,
  onClose,
  items,
  home,
  current,
  children,
}: {
  open: boolean;
  onClose: () => void;
  items: MenuItem[];
  home: MemberHome | null;
  current?: string;
  /** What else a member can do here, under their own link. */
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Menu" variant="drawer" className="max-w-sm overscroll-contain">
      <div data-lenis-prevent className="flex min-h-full flex-col px-6 pb-8">
        <div className="flex h-(--header-h) items-center justify-between">
          <span className="font-display text-2xl tracking-[0.32em] text-bone">MUSE</span>
          <CloseButton onClick={onClose} label="Close the menu" />
        </div>
        <nav aria-label="Menu" className="mt-2">
          <ul className="divide-y divide-bone/10 border-y border-bone/10">
            {items.map((item) => (
              <li key={item.label}>
                {"section" in item ? (
                  <SectionLink section={item.section} onClick={onClose} className={row}>
                    {item.label}
                  </SectionLink>
                ) : (
                  <Link href={item.href} onClick={onClose} aria-current={item.href === current ? "page" : undefined} className={row}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto flex flex-col items-stretch gap-3 pt-10 text-center">
          {home ? (
            home.href === current ? null : (
              <Link href={home.href} onClick={onClose} className="btn-primary">
                {home.label}
              </Link>
            )
          ) : (
            <>
              <Link href={signupHref("resident")} onClick={onClose} className="btn-primary">
                Start free
              </Link>
              <Link href="/login" onClick={onClose} className="btn-ghost">
                Sign in
              </Link>
              <p className="mt-1 text-ui text-ash">{FREE_TIER_LINE}</p>
            </>
          )}
          {children ? <div className="flex min-h-11 items-center justify-center">{children}</div> : null}
        </div>
      </div>
    </Dialog>
  );
}

/** The three lines that open it. */
export function MenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label="Menu"
      className="-mr-2.5 flex h-11 w-11 items-center justify-center rounded-full text-bone transition-colors hover:text-gilt focus-visible:outline-2 focus-visible:outline-gilt lg:hidden"
    >
      <svg aria-hidden viewBox="0 0 20 14" className="h-3.5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M0 1h20M0 7h20M0 13h20" />
      </svg>
    </button>
  );
}
