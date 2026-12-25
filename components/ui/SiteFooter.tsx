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
  /** On the landing page itself, Pricing is a room on the walk. */
  landing?: boolean;
  className?: string;
}) {
  return (
    <footer className={`flex flex-col items-center gap-4 text-center text-sm ${className}`}>
      <nav aria-label="Footer">
        <ul className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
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
      <p className="text-bone/65">{note}</p>
    </footer>
  );
}
