import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { parseIntent } from "@/lib/intent";
import { recordVisit } from "@/lib/visits";
import { VISITOR_COOKIE } from "@/lib/visitor";
import MuseumExperience from "@/components/museum/MuseumExperience";
import type { PublicMuseum } from "@/components/museum/types";
import { getGuestbook, getPublicMuseum, getViewer } from "./data";

// TODO(subdomains): serve <slug>.muse.app as well, with a rewrite in proxy.ts to /m/<slug>
// (and point museumUrl() in lib/slug.ts at the subdomain once DNS and certificates exist).

// No loading.tsx here on purpose: a museum that doesn't exist or is closed answers with a
// real 404, which a streamed page can't do. The 3D shows its own title card while it loads.

function describe(museum: PublicMuseum) {
  const bio = museum.artist.bio?.replace(/\s+/g, " ");
  if (bio) return bio.length > 160 ? `${bio.slice(0, 157).trimEnd()}…` : bio;
  const works = museum.rooms.reduce((n, r) => n + r.pieces.length, 0);
  return `A museum by ${museum.artist.name}: ${works} ${works === 1 ? "work" : "works"} to walk through in 3D.`;
}

export async function generateMetadata({ params }: PageProps<"/m/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const museum = await getPublicMuseum(slug);
  if (!museum) return { title: "Museum not found", robots: { index: false } };
  const description = describe(museum);
  return {
    title: museum.name,
    description,
    alternates: { canonical: `/m/${museum.slug}` },
    openGraph: { title: `${museum.name}, by ${museum.artist.name}`, description, url: `/m/${museum.slug}` },
    // the owner's look at a closed museum stays out of search results
    robots: museum.preview ? { index: false, follow: false } : undefined,
  };
}

/** The museum as text, for screen readers and search engines (the 3D can't be read aloud). */
function MuseumText({ museum }: { museum: PublicMuseum }) {
  return (
    <div className="sr-only">
      <h1>
        {museum.name}, a museum by {museum.artist.name}
      </h1>
      {museum.artist.bio ? <p>{museum.artist.bio}</p> : null}
      {museum.rooms.map((room) => (
        <section key={room.id}>
          <h2>{room.name}</h2>
          <ul>
            {room.pieces.map((p) => (
              <li key={p.id}>
                {p.title || "Untitled"}
                {p.year ? `, ${p.year}` : ""}
                {p.medium ? `. ${p.medium}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {museum.artist.email ? (
        <p>
          Contact: <a href={`mailto:${museum.artist.email}`}>{museum.artist.email}</a>
        </p>
      ) : null}
      {museum.artist.website ? (
        <p>
          Website: <a href={museum.artist.website}>{museum.artist.website}</a>
        </p>
      ) : null}
    </div>
  );
}

export default async function MuseumPage({ params, searchParams }: PageProps<"/m/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const museum = await getPublicMuseum(slug);
  if (!museum) notFound();
  const [viewer, guestbook, cookieStore, requestHeaders] = await Promise.all([
    getViewer(museum),
    getGuestbook(museum),
    cookies(),
    headers(),
  ]);

  // counted after the page is on its way, once per visitor per day
  if (!museum.preview) {
    const visit = {
      museumId: museum.id,
      ownerId: museum.artistId,
      viewerId: viewer?.id ?? null,
      cookieId: cookieStore.get(VISITOR_COOKIE)?.value,
      userAgent: requestHeaders.get("user-agent"),
      prefetch:
        requestHeaders.get("next-router-prefetch") === "1" ||
        /prefetch/i.test(requestHeaders.get("sec-purpose") ?? requestHeaders.get("purpose") ?? ""),
    };
    after(() => recordVisit(visit));
  }

  return (
    <main className="h-dvh overflow-hidden bg-ink">
      <MuseumText museum={museum} />
      <MuseumExperience museum={museum} viewer={viewer} guestbook={guestbook} intent={parseIntent(query.intent)} />
    </main>
  );
}
