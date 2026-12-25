import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import SignOutButton from "@/components/member/SignOutButton";
import SiteFooter from "@/components/ui/SiteFooter";
import { requireAdmin } from "./data";

export const metadata: Metadata = { title: { default: "Back room", template: "%s · Muse" }, robots: { index: false } };

/**
 * Muse's own back room: the skylight, the wordmark, a way back to the member's page.
 * The admin check runs here, above the pages' loading screens, so anyone else gets
 * a real 404 (once a loading screen has streamed, the status can't change).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin("/admin");
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />
      <header className="flex h-(--header-h) items-center justify-between gap-6 px-6 md:px-12">
        <Link href="/" className="font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
          <AdminNav />
          <Link href="/me" className="nav-link text-[0.625rem] uppercase tracking-[0.3em] text-bone/70">
            Your account
          </Link>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-8 md:px-10 md:pt-12">{children}</main>
      <SiteFooter className="px-6 pb-10" />
    </div>
  );
}
