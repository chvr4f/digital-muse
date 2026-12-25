import type { ReactNode } from "react";
import type { MemberHome } from "@/lib/memberHome";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/** The frame of every page outside the 3D walk and the Studio: skylight, header, footer. */
export default function SiteShell({
  children,
  home,
  header,
}: {
  children: ReactNode;
  /** See SiteHeader. */
  home?: MemberHome | null;
  header?: ReactNode;
}) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />
      <SiteHeader home={home}>{header}</SiteHeader>
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
