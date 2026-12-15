import Link from "next/link";

/** Shell for the pages outside the 3D museum: skylight backdrop, wordmark, a way back. */
export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <div aria-hidden className="skylight fixed inset-0 -z-10" />

      <header className="flex h-(--header-h) items-center justify-between px-6 md:px-12">
        <Link href="/" className="font-display text-2xl tracking-[0.32em] text-bone">
          MUSE
        </Link>
        <Link
          href="/"
          className="nav-link text-[0.6875rem] uppercase tracking-[0.28em] text-bone/70 transition-colors duration-300 hover:text-bone"
        >
          Back to the museum
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-16">{children}</main>

      <footer className="px-6 pb-10 text-center text-[0.625rem] uppercase tracking-[0.35em] text-bone/30">
        Muse © 2026
      </footer>
    </div>
  );
}
