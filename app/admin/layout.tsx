import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminNav from "@/components/admin/AdminNav";
import SignOutButton from "@/components/member/SignOutButton";
import SiteShell from "@/components/ui/SiteShell";
import { requireAdmin } from "./data";

export const metadata: Metadata = { title: { default: "Back room", template: "%s · Muse" }, robots: { index: false } };

/**
 * Muse's own back room.
 * The admin check runs here, above the pages' loading screens, so anyone else gets
 * a real 404 (once a loading screen has streamed, the status can't change).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin("/admin");
  return (
    <SiteShell home={{ href: "/me", label: "Your account" }} header={<SignOutButton />}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 pb-24 pt-6 md:px-10 md:pt-8">
        <AdminNav />
        {children}
      </div>
    </SiteShell>
  );
}
