import Link from "next/link";

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/credits", label: "Credits" },
];

/** Small print and the legal links: at the foot of the landing page's last room and of every other page. */
export default function SiteFooter({ note = "Muse © 2026", className = "" }: { note?: string; className?: string }) {
  return (
    <footer
      className={`flex flex-col items-center gap-5 text-center text-[0.625rem] uppercase tracking-[0.35em] ${className}`}
    >
      <p className="text-bone/30">{note}</p>
      <nav aria-label="Legal">
        <ul className="flex items-center gap-8">
          {LEGAL_LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="nav-link text-bone/70 transition-colors duration-300 hover:text-bone"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
