import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { textLink } from "@/components/auth/fields";
import { PageBody, PageTitle } from "@/components/ui/PageBody";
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

/** `picture` is a path under `public/`. */
type Entry = { file: string; title: string; byline?: ReactNode; credit: Credit; picture?: string; aspect: number };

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
          Model by{" "}
          {author.url ? (
            <a href={author.url} className={textLink}>
              {author.name}
            </a>
          ) : (
            author.name
          )}
        </>
      ),
      credit,
      picture: credit.portrait,
      aspect: 0.8,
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
    return [{ file: image.file, title: credit.title ?? image.title ?? image.file, byline, credit, picture: image.file, aspect: image.aspect }];
  });
}

/** The works in the demo exhibition, all from one open collection. */
const demoEntries: Entry[] = DEMO_CREDITS.map(({ source, ...work }) => ({ ...work, picture: work.file, credit: { source, license: CC0 } }));

/** Where a work comes from and under which license, in one line. */
function Source({ credit }: { credit: Credit }) {
  if (!credit.license) return <>Source and license to be added</>;
  return credit.license.url ? (
    <a href={credit.license.url} className="underline decoration-bone/20 underline-offset-4 transition-colors hover:text-bone">
      {credit.license.name}
    </a>
  ) : (
    <>{credit.license.name}</>
  );
}

function Caption({ entry: { title, byline, credit } }: { entry: Entry }) {
  return (
    <figcaption className="mt-3">
      <p className="text-ui font-medium leading-snug text-bone">
        {credit.source ? (
          <a href={credit.source} className="underline-offset-4 transition-colors hover:text-gilt-bright hover:underline">
            {title}
          </a>
        ) : (
          title
        )}
      </p>
      {byline ? <p className="mt-1 text-note text-ash">{byline}</p> : null}
      <p className="mt-1 text-note text-stone">
        <Source credit={credit} />
      </p>
    </figcaption>
  );
}

function Wing({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  const id = title.toLowerCase().replaceAll(" ", "-");
  return (
    <section aria-labelledby={id} className="mt-14 md:mt-20">
      <div className="mb-6 flex flex-col gap-1 border-t border-bone/10 pt-6 md:flex-row md:items-baseline md:justify-between md:gap-8">
        <h2 id={id} className="font-display text-[1.75rem] leading-tight text-bone md:text-[2rem]">
          {title}
        </h2>
        <p className="text-ui text-ash">{note}</p>
      </div>
      {children}
    </section>
  );
}

/** Pictures in rows of one height, each as wide as its own proportions ask: nothing is cropped. */
function Rows({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-9 [--row:9.5rem] sm:[--row:12rem] lg:[--row:14rem]">
      {entries.map((entry) => (
        <li key={entry.file} style={{ flex: `${entry.aspect} 1 calc(var(--row) * ${entry.aspect})`, maxWidth: `calc(var(--row) * ${entry.aspect * 1.6})` }}>
          <figure>
            {entry.picture ? (
              <span className="relative block w-full bg-charcoal" style={{ aspectRatio: entry.aspect }}>
                <Image src={`/${entry.picture}`} alt="" fill sizes="(min-width: 64rem) 24rem, (min-width: 40rem) 45vw, 90vw" />
              </span>
            ) : null}
            <Caption entry={entry} />
          </figure>
        </li>
      ))}
    </ul>
  );
}

export default function CreditsPage() {
  return (
    <PageBody>
      <PageTitle
        title="The collection, with thanks"
        lede="The paintings in these halls are public-domain works from museum collections. The sculpture is 3D scans and models shared by museums and artists. Each piece is here with its source and license."
      />
      <Wing title="Sculpture" note="Compressed for the web, otherwise unchanged">
        <ul className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
          {modelEntries().map((entry) => (
            <li key={entry.file}>
              <figure>
                <span className="relative block aspect-[4/5] overflow-hidden rounded-md bg-plaque">
                  {entry.picture ? (
                    <Image src={`/${entry.picture}`} alt="" fill sizes="(min-width: 64rem) 14rem, (min-width: 40rem) 30vw, 45vw" className="object-cover" />
                  ) : null}
                </span>
                <Caption entry={entry} />
              </figure>
            </li>
          ))}
        </ul>
      </Wing>
      <Wing title="Paintings" note="On the walls of the landing page">
        <Rows entries={paintingEntries()} />
      </Wing>
      <Wing title="The demo exhibition" note="From The Met's Open Access collection">
        <Rows entries={demoEntries} />
      </Wing>
    </PageBody>
  );
}
