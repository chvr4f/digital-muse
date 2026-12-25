import type { Metadata } from "next";
import type { ReactNode } from "react";
import SignOutButton from "@/components/member/SignOutButton";
import SiteShell from "@/components/ui/SiteShell";
import { memberHome } from "@/lib/memberHome";

export const metadata: Metadata = { title: { default: "Your account", template: "%s · Muse" }, robots: { index: false } };

/** A member's own pages (collectors and artists alike), with a way out. */
export default async function MeLayout({ children }: { children: ReactNode }) {
  return (
    <SiteShell home={await memberHome().catch(() => null)} header={<SignOutButton />}>
      <div className="mx-auto w-full max-w-5xl px-5 pb-24 pt-10 md:px-10 md:pt-14">{children}</div>
    </SiteShell>
  );
}
