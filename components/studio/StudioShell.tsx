"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { STUDIO_FEATURES, findPlan, planIncludes, type PlanSlug, type StudioFeature } from "@/lib/plans";
import SignOutButton from "@/components/member/SignOutButton";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import Icon, { type IconName } from "@/components/ui/Icon";
import NotificationBell from "./NotificationBell";
import { UpgradeProvider, useUpgrade } from "./Upgrade";
import { ProgressLine } from "./ui";

type Item = { href: string; label: string; icon: IconName; feature?: StudioFeature["id"] };

/** Three groups: the collection, the people who come to see it, and the museum itself. */
const NAV: Item[][] = [
  [
    { href: "/studio", label: "Home", icon: "home" },
    { href: "/studio/artworks", label: "Artworks", icon: "picture" },
    { href: "/studio/rooms", label: "Rooms", icon: "rooms" },
  ],
  [
    { href: "/studio/visitors", label: "Visitors", icon: "visitors", feature: "analytics" },
    { href: "/studio/enquiries", label: "Enquiries", icon: "mail", feature: "store" },
    { href: "/studio/guestbook", label: "Guestbook", icon: "book" },
  ],
  [
    { href: "/studio/share", label: "Share", icon: "share" },
    { href: "/studio/following", label: "Following", icon: "heart" },
    { href: "/studio/settings", label: "Settings", icon: "settings" },
  ],
];

/** The four within a thumb's reach on phones; the rest are behind Menu. */
const TABS = [...NAV[0], NAV[2][0]];

/** How many things wait behind a sidebar link, in gilt, with what they are for screen readers. */
function Waiting({ n, one, many }: { n: number; one: string; many: string }) {
  if (!n) return null;
  return (
    <span className="rounded-full bg-gilt/15 px-2 py-0.5 text-note leading-none tracking-normal text-gilt lining-nums">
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

const rowClass = (active: boolean) =>
  `group flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt lg:h-9.5 ${
    active ? "bg-bone/9 text-bone" : "text-ash hover:bg-bone/5 hover:text-bone"
  }`;

function NavRow({ item, data, onNavigate }: { item: Item; data: ShellData; onNavigate?: () => void }) {
  const active = isActive(usePathname(), item.href);
  const upgrade = useUpgrade();
  const feature = STUDIO_FEATURES.find((f) => f.id === item.feature);
  const icon = <Icon name={item.icon} className={`h-5 w-5 ${active ? "text-gilt" : "text-stone group-hover:text-ash"}`} />;

  // not in the plan (and nothing already waiting there): the row says which plan opens it
  if (feature && !planIncludes(data.plan, feature.plan) && !(item.href === "/studio/enquiries" && data.newEnquiries > 0)) {
    const tier = findPlan(feature.plan)?.tier;
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${item.label}: on the ${tier} plan`}
        onClick={() => {
          onNavigate?.();
          upgrade({ title: feature.name, blurb: feature.blurb, plan: feature.plan });
        }}
        className={rowClass(false)}
      >
        {icon}
        <span className="flex-1">{item.label}</span>
        <span className="flex items-center gap-1.5 text-note font-normal text-stone">
          <Icon name="lock" className="h-3.5 w-3.5" />
          {tier}
        </span>
      </button>
    );
  }
  return (
    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={rowClass(active)}>
      {icon}
      <span className="flex-1">{item.label}</span>
      {item.href === "/studio/artworks" ? (
        <span className="text-note font-normal text-stone lining-nums">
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
}

/** The museum's own nameplate: its name, whether the doors are open, and the way in. */
function Nameplate({ museum, onNavigate }: { museum: ShellData["museum"]; onNavigate?: () => void }) {
  return (
    <Link
      href={`/m/${museum.slug}`}
      onClick={onNavigate}
      className="group flex items-start justify-between gap-3 rounded-md border border-bone/12 bg-plaque px-4 py-3.5 transition-colors hover:border-bone/28 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gilt"
    >
      <span className="min-w-0">
        <span className="line-clamp-2 break-words font-display text-[1.3125rem] leading-[1.15] text-bone">{museum.name}</span>
        <span className="mt-1.5 flex items-center gap-2 text-note text-ash">
          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${museum.is_published ? "bg-gilt" : "border border-stone"}`} />
          {museum.is_published ? "Open to visitors" : "Private preview"}
        </span>
      </span>
      <Icon name="out" className="mt-1 h-4 w-4 text-stone transition-colors group-hover:text-bone" />
      <span className="sr-only">. Visit your museum</span>
    </Link>
  );
}

function Sidebar({ data, bell, onNavigate }: { data: ShellData; bell?: ReactNode; onNavigate?: () => void }) {
  const tier = findPlan(data.plan);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[4.5rem] shrink-0 items-center justify-between gap-4 pl-6 pr-4">
        <Link href="/" onClick={onNavigate} className="font-display text-[1.375rem] tracking-[0.28em] text-bone">
          MUSE
        </Link>
        {bell}
      </div>

      {/* the list scrolls on a very short window; the plan and the account stay in sight */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 pb-5">
        <Nameplate museum={data.museum} onNavigate={onNavigate} />
        <nav aria-label="Studio" className="flex flex-col gap-3">
          {NAV.map((group) => (
            <ul key={group[0].href} className="flex flex-col gap-0.5 border-t border-bone/8 pt-3 first:border-0 first:pt-0">
              {group.map((item) => (
                <li key={item.href}>
                  <NavRow item={item} data={data} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          ))}
        </nav>
      </div>

      <div className="flex shrink-0 flex-col gap-4 border-t border-bone/10 px-6 pb-5 pt-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Link href="/studio/settings#plan" onClick={onNavigate} className="nav-link text-ui font-medium text-bone">
              {tier?.tier} plan
            </Link>
            {data.plan !== "patron" ? (
              <Link href="/pricing" onClick={onNavigate} className="nav-link text-ui font-medium text-gilt">
                Upgrade
              </Link>
            ) : null}
          </div>
          {data.artworkLimit !== null ? (
            <ProgressLine value={Math.min(1, data.artworkCount / data.artworkLimit)} />
          ) : null}
          <p className="text-note text-stone lining-nums">
            {data.artworkLimit !== null
              ? `${data.artworkCount} of ${data.artworkLimit} pieces`
              : `${data.artworkCount} ${data.artworkCount === 1 ? "piece" : "pieces"}, no limit`}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="min-w-0 truncate text-note text-stone">{data.email}</span>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

/** The studio frame: a sidebar on wide screens; on phones a slim top bar, and the main pages along the foot of the screen. */
export default function StudioShell({ data, children }: { data: ShellData; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const elsewhere = !TABS.some((item) => isActive(pathname, item.href));
  const waiting = data.waitingEntries + data.newEnquiries;
  // the bell's count: what the server last said, then zero once the member has looked
  const [unread, setUnread] = useState(data.unread);
  const [serverUnread, setServerUnread] = useState(data.unread);
  if (data.unread !== serverUnread) {
    setServerUnread(data.unread);
    setUnread(data.unread);
  }
  const seen = useCallback(() => setUnread(0), []);
  const tabClass = (active: boolean) =>
    `relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.75rem] font-medium leading-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt ${
      active ? "text-bone" : "text-stone"
    }`;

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

        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-bone/10 bg-[#0c0b0c] lg:block print:hidden">
          <Sidebar data={data} bell={<NotificationBell unread={unread} onSeen={seen} />} />
        </aside>

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-bone/10 bg-ink/90 pl-5 pr-3 backdrop-blur-md lg:hidden print:hidden">
          <Link href="/" className="font-display text-xl tracking-[0.28em] text-bone">
            MUSE
          </Link>
          <NotificationBell unread={unread} onSeen={seen} />
        </header>

        <nav
          aria-label="Main pages"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-bone/12 bg-[#0c0b0c]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden"
        >
          <ul className="mx-auto grid h-15 max-w-xl grid-cols-5">
            {TABS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
                    <Icon name={item.icon} className={`h-[1.375rem] w-[1.375rem] ${active ? "text-gilt" : ""}`} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                className={tabClass(elsewhere)}
              >
                <span className="relative">
                  <Icon name="menu" className={`h-[1.375rem] w-[1.375rem] ${elsewhere ? "text-gilt" : ""}`} />
                  {waiting ? <span aria-hidden className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-gilt" /> : null}
                </span>
                Menu
                {waiting ? <span className="sr-only">, {waiting} waiting for you</span> : null}
              </button>
            </li>
          </ul>
        </nav>
        <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="Studio menu" variant="left">
          <Sidebar
            data={data}
            bell={<CloseButton onClick={() => setMenuOpen(false)} label="Close menu" />}
            onNavigate={() => setMenuOpen(false)}
          />
        </Dialog>

        <main id="studio-main" tabIndex={-1} className="outline-none lg:pl-64 print:pl-0">
          <div className="mx-auto w-full max-w-[76rem] px-5 pb-32 pt-8 md:px-10 md:pt-11 lg:pb-24 print:max-w-none print:p-0">
            {children}
          </div>
        </main>
      </div>
    </UpgradeProvider>
  );
}
