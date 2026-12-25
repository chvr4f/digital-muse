import Link from "next/link";
import { DEMO_PATH } from "@/lib/demo";
import SectionLink from "./SectionLink";

const LINKS = [
  { href: "/museums", label: "Now showing" },
  { href: DEMO_PATH, label: "Demo" },
  { href: "/pricing", label: "Pricing" },
  { href: "/help", label: "Help" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/credits", label: "Credits" },
];

const link = "nav-link text-bone/85 transition-colors duration-300 hover:text-bone";

/** Small print and the site's links: at the foot of the landing page's last room and of every other page. */
export default function SiteFooter({
  note = "Muse © 2026",
  landing = false,
  className = "",
}: {
  note?: string;
  /** On the landing page itself, Pricing is a room on the walk, and the bar stays centred under it. */
  landing?: boolean;
  className?: string;
}) {
  return (
    <footer
      className={
        landing
          ? `flex flex-col items-center gap-4 text-center text-ui ${className}`
          : `flex flex-col-reverse gap-6 border-t border-bone/10 px-5 py-8 text-ui md:px-10 lg:flex-row lg:items-center lg:justify-between xl:px-12 ${className}`
      }
    >
      {landing ? null : <p className="text-stone">{note}</p>}
      <nav aria-label="Footer">
        <ul
          className={
            landing
              ? "flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5"
              : "grid grid-cols-2 gap-x-7 gap-y-1 sm:flex sm:flex-wrap sm:gap-y-2.5"
          }
        >
          {LINKS.map(({ href, label }) => (
            <li key={href} className={landing ? "" : "max-sm:flex max-sm:min-h-11 max-sm:items-center"}>
              {landing && href === "/pricing" ? (
                <SectionLink section="membership" className={link}>
                  {label}
                </SectionLink>
              ) : (
                <Link href={href} className={link}>
                  {label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </nav>
      {landing ? <p className="text-ash">{note}</p> : null}
    </footer>
  );
}
