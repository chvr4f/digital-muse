import Link from "next/link";

export default function MuseumNotFound() {
  return (
    <main className="skylight flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink px-6 text-center">
      <p className="museum-label">Muse</p>
      <h1 className="headline text-bone" style={{ fontSize: "clamp(2.2rem, 5vw, 3.6rem)" }}>
        This museum isn&apos;t open.
      </h1>
      <p className="max-w-md text-sm font-light leading-relaxed text-bone/60">
        It may be closed for now, or its address may have changed. Check the link with the artist who sent it.
      </p>
      <Link href="/" className="btn-ghost mt-2">
        Visit Muse
      </Link>
    </main>
  );
}
