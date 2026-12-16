import Link from "next/link";
import type { ReactNode } from "react";
import SignOutButton from "./SignOutButton";

/** Frame for the signed-in areas (onboarding, studio): skylight backdrop, wordmark, who's here, sign out. */
export default function MemberShell({ who, children }: { who?: string | null; children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />
      <header className="flex h-(--header-h) items-center justify-between gap-6 px-6 md:px-12">
        <Link href="/" className="font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>
        <div className="flex items-center gap-8">
          {who ? (
            <span className="hidden max-w-[16rem] truncate text-[0.6875rem] uppercase tracking-[0.28em] text-bone/45 sm:inline">
              {who}
            </span>
          ) : null}
          <SignOutButton />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-16">{children}</main>
    </div>
  );
}
