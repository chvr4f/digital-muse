import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import SignOutButton from "@/components/member/SignOutButton";
import SiteFooter from "@/components/ui/SiteFooter";

export const metadata: Metadata = { title: { default: "Your account", template: "%s · Muse" }, robots: { index: false } };

/** A member's own pages (collectors and artists alike): the skylight, the wordmark, a way out. */
export default function MeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />
      <header className="flex h-(--header-h) items-center justify-between gap-6 px-6 md:px-12">
        <Link href="/" className="font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>
        <SignOutButton />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-8 md:px-10 md:pt-12">{children}</main>
      <SiteFooter className="px-6 pb-10" />
    </div>
  );
}
