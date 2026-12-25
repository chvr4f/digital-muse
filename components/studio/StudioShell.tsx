"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { STUDIO_FEATURES, findPlan, planIncludes, type PlanSlug } from "@/lib/plans";
import { museumDomain } from "@/lib/slug";
import SignOutButton from "@/components/member/SignOutButton";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import NotificationBell from "./NotificationBell";
import { UpgradeProvider, useUpgrade } from "./Upgrade";
import { Badge, ProgressLine } from "./ui";

const NAV = [
  { href: "/studio", label: "Home" },
  { href: "/studio/artworks", label: "Artworks" },
  { href: "/studio/rooms", label: "Rooms" },
  { href: "/studio/visitors", label: "Visitors" },
  { href: "/studio/enquiries", label: "Enquiries" },
  { href: "/studio/guestbook", label: "Guestbook" },
  { href: "/studio/share", label: "Share" },
  { href: "/studio/following", label: "Following" },
  { href: "/studio/settings", label: "Settings" },
] as const;

/** How many things wait behind a sidebar link, in gilt, with what they are for screen readers. */
function Waiting({ n, one, many }: { n: number; one: string; many: string }) {
  if (!n) return null;
  return (
    <span className="rounded-full bg-gilt/15 px-2 py-0.5 text-[0.75rem] leading-none tracking-normal text-gilt lining-nums">
      <span className="sr-only">, </span>
      {n}
      <span className="sr-only"> {n === 1 ? one : many}</span>
    </span>
  );
}

export type ShellData = {
  museum: { name: string; slug: string; is_published: boolean };
  plan: PlanSlug;
  requestedPlan: PlanSlug | null;
  email: string | null;
  artworkCount: number;
  artworkLimit: number | null;
  /** Unread notifications, for the bell. */
  unread: number;
  /** Guests' guestbook entries to let in, and enquiries nobody has opened. */
  waitingEntries: number;
  newEnquiries: number;
};

function isActive(pathname: string, href: string) {
  return href === "/studio" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function Sidebar({ data, bell, onNavigate }: { data: ShellData; bell?: ReactNode; onNavigate?: () => void }) {
  const pathname = usePathname();
  const upgrade = useUpgrade();
  const tier = findPlan(data.plan);

  return (
    <div className="flex min-h-full flex-col gap-10 px-6 py-8">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" onClick={onNavigate} className="font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>
        {bell}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[0.75rem] uppercase tracking-[0.35em] text-bone/40">Your museum</p>
        <p className="font-display text-xl font-light leading-tight text-bone">{data.museum.name}</p>
        <p className="flex items-center gap-2 text-xs font-light text-bone/50">
          <span
            aria-hidden
            className={`h-1.5 w-1.5 rounded-full ${data.museum.is_published ? "bg-gilt" : "bg-bone/30"}`}
          />
          {data.museum.is_published ? "Open to visitors" : "Private preview"}
        </p>
        <p className="truncate text-xs font-light text-bone/35">{museumDomain(data.museum.slug)}</p>
      </div>

      <nav aria-label="Studio" className="flex flex-col gap-1">
        {NAV.filter((item) => {
          if (item.href === "/studio/visitors") return planIncludes(data.plan, "curator");
          if (item.href === "/studio/enquiries") return planIncludes(data.plan, "patron") || data.newEnquiries > 0;
          return true;
        }).map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group relative flex items-center justify-between py-3.5 pl-4 text-[0.75rem] lg:py-2.5 uppercase tracking-[0.3em] transition-colors ${
                active ? "text-gilt" : "text-bone/65 hover:text-bone"
              }`}
            >
              <span
                aria-hidden
                className={`absolute left-0 top-1/2 h-4 w-px -translate-y-1/2 transition-colors ${
                  active ? "bg-gilt" : "bg-transparent group-hover:bg-bone/30"
                }`}
              />
              {item.label}
              {item.href === "/studio/artworks" ? (
                <span className="text-[0.75rem] tracking-[0.15em] text-bone/35">
                  <span className="sr-only">, </span>
                  {data.artworkCount}
                  <span className="sr-only"> {data.artworkCount === 1 ? "piece" : "pieces"}</span>
                </span>
              ) : item.href === "/studio/enquiries" ? (
                <Waiting n={data.newEnquiries} one="new" many="new" />
              ) : item.href === "/studio/guestbook" ? (
                <Waiting n={data.waitingEntries} one="guest waiting" many="guests waiting" />
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-col gap-1">
        <p className="mb-2 text-[0.75rem] uppercase tracking-[0.35em] text-bone/35">Grow your museum</p>
        {/* only what's built; what's still coming is listed once, with the plans in Settings */}
        {STUDIO_FEATURES.filter(
          // visitors and enquiries stand in the list above, under the same name, once they're in the plan
          (f) => f.href && !(NAV.some((item) => item.label === f.name) && planIncludes(data.plan, f.plan)),
        ).map((feature) => {
          const included = planIncludes(data.plan, feature.plan);
          const row =
            "flex items-center justify-between gap-2 whitespace-nowrap py-3 pl-3 text-left text-[0.75rem] uppercase tracking-[0.16em] text-bone/45 transition-colors hover:text-bone/80";
          // in the plan: straight to where it lives
          if (included && feature.href) {
            return (
              <Link
                key={feature.id}
                href={feature.href}
                onClick={onNavigate}
                aria-label={`${feature.name}: included in your plan. Open it`}
                className={row}
              >
                {feature.name}
                <Badge tone="open">Included</Badge>
              </Link>
            );
          }
          return (
            <button
              key={feature.id}
              type="button"
              aria-haspopup="dialog"
              aria-label={`${feature.name}: on the ${findPlan(feature.plan)?.tier} plan`}
              onClick={() => {
                onNavigate?.();
                upgrade({ title: feature.name, blurb: feature.blurb, plan: feature.plan });
              }}
              className={row}
            >
              <span className="flex items-center gap-2">
                <svg aria-hidden viewBox="0 0 12 12" className="h-2.5 w-2.5 text-bone/35">
                  <path d="M3 5V3.6a3 3 0 0 1 6 0V5" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  <rect x="2" y="5" width="8" height="6" rx="1" fill="currentColor" />
                </svg>
                {feature.name}
              </span>
              <Badge tone="gilt">{findPlan(feature.plan)?.tier}</Badge>
            </button>
          );
        })}
        <Link
          href="/studio/settings#plan"
          onClick={onNavigate}
          className="py-3 pl-3 text-[0.75rem] font-light text-bone/45 underline decoration-bone/20 underline-offset-4 transition-colors hover:text-bone"
        >
          What&apos;s coming next
        </Link>
      </div>

      <div className="mt-auto flex flex-col gap-5 border-t border-bone/10 pt-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[0.75rem] uppercase tracking-[0.3em] text-bone/70">{tier?.tier} plan</span>
            {data.plan !== "patron" ? (
              <Link href="/pricing" onClick={onNavigate} className="nav-link text-[0.75rem] uppercase tracking-[0.3em] text-gilt">
                Upgrade
              </Link>
            ) : null}
          </div>
          {data.artworkLimit !== null ? (
            <>
              <ProgressLine value={Math.min(1, data.artworkCount / data.artworkLimit)} />
              <p className="text-[0.75rem] font-light text-bone/45">
                {data.artworkCount} of {data.artworkLimit} pieces
              </p>
            </>
          ) : (
            <p className="text-[0.75rem] font-light text-bone/45">{data.artworkCount} pieces · no limit</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="min-w-0 truncate text-[0.75rem] font-light text-bone/40">{data.email}</span>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

/** The studio frame: a sidebar on wide screens, a top bar with a slide-in menu on phones. */
export default function StudioShell({ data, children }: { data: ShellData; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const current = NAV.find((item) => isActive(pathname, item.href))?.label ?? "Studio";
  // the bell's count: what the server last said, then zero once the member has looked
  const [unread, setUnread] = useState(data.unread);
  const [serverUnread, setServerUnread] = useState(data.unread);
  if (data.unread !== serverUnread) {
    setServerUnread(data.unread);
    setUnread(data.unread);
  }
  const seen = useCallback(() => setUnread(0), []);

  return (
    <UpgradeProvider requested={data.requestedPlan}>
      <div className="studio relative isolate min-h-screen">
        <a
          href="#studio-main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("studio-main")?.focus();
          }}
          className="btn-primary btn-compact sr-only z-50 focus:not-sr-only focus:!fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        <div aria-hidden className="skylight fixed inset-0 -z-10 print:hidden" />

        <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 overflow-y-auto border-r border-bone/10 bg-ink/55 backdrop-blur-md lg:block print:hidden">
          <Sidebar data={data} bell={<NotificationBell unread={unread} onSeen={seen} />} />
        </aside>

        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-bone/10 bg-ink/80 px-5 backdrop-blur-md lg:hidden print:hidden">
          <Link href="/" className="font-display text-xl tracking-[0.32em] text-bone">
            MUSE
          </Link>
          <span className="text-[0.75rem] uppercase tracking-[0.3em] text-bone/50">{current}</span>
          <div className="flex items-center gap-2">
            <NotificationBell unread={unread} onSeen={seen} />
            {/* 44 px tall to tap, however small the word */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              className="-mr-3 flex min-h-11 items-center gap-2 px-3 text-[0.75rem] uppercase tracking-[0.3em] text-bone/80"
            >
              <span aria-hidden className="flex w-4 flex-col gap-1">
                <span className="h-px bg-current" />
                <span className="h-px bg-current" />
                <span className="h-px bg-current" />
              </span>
              Menu
            </button>
          </div>
        </header>
        <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Studio menu" variant="left">
          <div className="relative min-h-full">
            <div className="absolute right-4 top-6">
              <CloseButton onClick={() => setMenuOpen(false)} label="Close menu" />
            </div>
            <Sidebar data={data} onNavigate={() => setMenuOpen(false)} />
          </div>
        </Dialog>

        <main id="studio-main" tabIndex={-1} className="outline-none lg:pl-72 print:pl-0">
          <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-8 md:px-10 md:pt-12 print:max-w-none print:p-0">{children}</div>
        </main>
      </div>
    </UpgradeProvider>
  );
}
