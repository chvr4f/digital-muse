import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { parseIntent } from "@/lib/intent";
import { addressOf, recordVisit } from "@/lib/visits";
import { SITE_URL } from "@/lib/site";
import { VISITOR_COOKIE } from "@/lib/visitor";
import MuseumExperience from "@/components/museum/MuseumExperience";
import MuseumText from "@/components/museum/MuseumText";
import JsonLd from "@/components/ui/JsonLd";
import type { PublicMuseum } from "@/components/museum/types";
import { getCurrentAddress, getGuestbook, getPublicMuseum, getViewer } from "./data";

// TODO(subdomains): serve <slug>.muse.app as well, with a rewrite in proxy.ts to /m/<slug>
// (and point museumUrl() in lib/slug.ts at the subdomain once DNS and certificates exist).

// No loading.tsx here on purpose: a museum that doesn't exist or is closed answers with a
// real 404, which a streamed page can't do. The 3D shows its own title card while it loads.

function describe(museum: PublicMuseum) {
  const bio = museum.artist.bio?.replace(/\s+/g, " ");
  if (bio) return bio.length > 160 ? `${bio.slice(0, 157).trimEnd()}…` : bio;
  const works = museum.rooms.reduce((n, r) => n + r.pieces.length, 0);
  if (works === 0) return `A museum by ${museum.artist.name}, to walk through in 3D.`;
  return `A museum by ${museum.artist.name}: ${works} ${works === 1 ? "work" : "works"} to walk through in 3D.`;
}

/** For search engines: the museum as a collection, with its first works. */
function structured(museum: PublicMuseum) {
  const url = new URL(`/m/${museum.slug}`, SITE_URL).href;
  const artist = { "@type": "Person", name: museum.artist.name };
  return {
    "@type": "CollectionPage",
    name: museum.name,
    url,
    description: describe(museum),
    author: artist,
    hasPart: museum.rooms
      .flatMap((room) => room.pieces)
      .slice(0, 30)
      .map((piece) => ({
        "@type": "VisualArtwork",
        name: piece.title ?? "Untitled",
        url: new URL(`/m/${museum.slug}/w/${piece.id}`, SITE_URL).href,
        image: piece.url,
        creator: artist,
        ...(piece.medium ? { artMedium: piece.medium } : {}),
        ...(piece.year ? { dateCreated: String(piece.year) } : {}),
      })),
  };
}

/** `?show=<room>`: one exhibition on its own (see getPublicMuseum). */
function askedFor(query: { [key: string]: string | string[] | undefined }) {
  const { show } = query;
  return typeof show === "string" && z.uuid().safeParse(show).success ? show : null;
}

export async function generateMetadata({ params, searchParams }: PageProps<"/m/[slug]">): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const museum = await getPublicMuseum(slug, askedFor(query));
  if (!museum) return { title: "Museum not found", robots: { index: false } };
  const description = describe(museum);
  return {
    title: museum.name,
    description,
    alternates: { canonical: `/m/${museum.slug}` },
    openGraph: {
      title: museum.name === museum.artist.name ? `A museum by ${museum.artist.name}` : `${museum.name}, by ${museum.artist.name}`,
      description,
      url: `/m/${museum.slug}`,
    },
    // the owner's look at a closed museum stays out of search results
    robots: museum.preview ? { index: false, follow: false } : undefined,
  };
}

export default async function MuseumPage({ params, searchParams }: PageProps<"/m/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const museum = await getPublicMuseum(slug, askedFor(query));
  if (!museum) {
    // the museum may have moved: its old links and printed codes still lead to it
    const moved = await getCurrentAddress(slug);
    if (!moved || moved === slug) notFound();
    const rest = new URLSearchParams(Object.entries(query).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
    permanentRedirect(`/m/${moved}${rest.size ? `?${rest}` : ""}`);
  }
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
      // inside another site browsers keep no cookie for us, so each load would look like a new visitor
      embeddedFrom:
        requestHeaders.get("sec-fetch-dest") === "iframe" ? addressOf(requestHeaders) : null,
      userAgent: requestHeaders.get("user-agent"),
      prefetch:
        requestHeaders.get("next-router-prefetch") === "1" ||
        /prefetch/i.test(requestHeaders.get("sec-purpose") ?? requestHeaders.get("purpose") ?? ""),
    };
    after(() => recordVisit(visit));
  }

  return (
    <>
      {museum.preview ? null : <JsonLd data={structured(museum)} />}
      <MuseumExperience
        museum={museum}
        viewer={viewer}
        guestbook={guestbook}
        intent={parseIntent(query.intent)}
        asPage={query.as === "page"}
        text={<MuseumText museum={museum} />}
      />
    </>
  );
}
