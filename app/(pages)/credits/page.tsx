import type { Metadata } from "next";
import type { ReactNode } from "react";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import { CC0, IMAGE_CREDITS, MODEL_CREDITS, type Credit } from "@/lib/credits";
import { DEMO_CREDITS } from "@/lib/demo";
import {
  CORRIDOR_MODELS,
  MEMBERSHIP_MODELS,
  PAINTING_IMAGES,
  PAINTING_MODELS,
  SCULPTURE_MODEL,
  STORE_MODELS,
  type CustomModel,
} from "@/lib/customModels";

export const metadata: Metadata = {
  title: "Credits",
  description: "The sculpture and paintings in the Muse museum, with their sources and licenses.",
};

type Entry = { file: string; title: string; byline?: ReactNode; credit: Credit };

const LINK = "underline decoration-bone/25 underline-offset-4 transition-colors duration-300 hover:text-bone hover:decoration-gilt";

/** Every model the scene shows, once each, in the order a visitor meets them. */
function modelEntries(): Entry[] {
  const used = [
    SCULPTURE_MODEL,
    ...CORRIDOR_MODELS,
    ...Object.values(PAINTING_MODELS),
    ...STORE_MODELS,
    ...MEMBERSHIP_MODELS,
  ];
  const files = new Set(used.filter((model): model is CustomModel => model !== null).map((model) => model.file));
  return [...files].map((file) => {
    const credit = MODEL_CREDITS[file] ?? {};
    const author = credit.author;
    return {
      file,
      title: credit.title ?? file,
      byline: author && (
        <>
          3D model by{" "}
          {author.url ? (
            <a href={author.url} className={LINK}>
              {author.name}
            </a>
          ) : (
            author.name
          )}
        </>
      ),
      credit,
    };
  });
}

/** Every painting image the scene shows, once each. */
function paintingEntries(): Entry[] {
  const seen = new Set<string>();
  return Object.values(PAINTING_IMAGES).flatMap((image) => {
    if (seen.has(image.file)) return [];
    seen.add(image.file);
    const credit = IMAGE_CREDITS[image.file] ?? {};
    const byline = [image.artist, image.year].filter(Boolean).join(", ") || image.medium;
    return [{ file: image.file, title: credit.title ?? image.title ?? image.file, byline, credit }];
  });
}

/** The works in the demo exhibition, all from one open collection. */
const demoEntries: Entry[] = DEMO_CREDITS.map(({ source, ...work }) => ({ ...work, credit: { source, license: CC0 } }));

function CreditList({ heading, entries }: { heading: string; entries: Entry[] }) {
  return (
    <section className="mt-16 w-full">
      <h2 className="museum-label mb-4">{heading}</h2>
      <ul className="divide-y divide-bone/10 border-y border-bone/10">
        {entries.map(({ file, title, byline, credit }) => (
          <li key={file} className="py-5">
            <p className="font-display text-xl leading-snug text-bone md:text-2xl">
              {credit.source ? (
                <a href={credit.source} className={LINK}>
                  {title}
                </a>
              ) : (
                title
              )}
            </p>
            {byline && <p className="mt-1 text-sm font-light text-bone/60">{byline}</p>}
            <p className="mt-2 text-[0.625rem] uppercase tracking-[0.25em] text-bone/45">
              {credit.license ? (
                credit.license.url ? (
                  <a href={credit.license.url} className={LINK}>
                    {credit.license.name}
                  </a>
                ) : (
                  credit.license.name
                )
              ) : (
                "Source and license to be added"
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CreditsPage() {
  return (
    <PlaceholderPage
      label="Credits"
      title={
        <>
          The collection,
          <br />
          <span className="italic">with thanks.</span>
        </>
      }
    >
      <Lede>
        The paintings in these halls are public-domain works from museum collections. The sculpture is 3D
        scans and models shared by museums and artists. Each piece is listed here with its source and
        license.
      </Lede>
      <CreditList heading="Sculpture" entries={modelEntries()} />
      <CreditList heading="Paintings" entries={paintingEntries()} />
      <CreditList heading="The demo exhibition, from The Met's Open Access collection" entries={demoEntries} />
      <p className="mt-12 max-w-md text-xs font-light leading-relaxed text-bone/45">
        The 3D models were compressed for the web (Draco geometry, WebP textures) and are otherwise
        unchanged.
      </p>
    </PlaceholderPage>
  );
}
