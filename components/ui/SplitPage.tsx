import type { ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import discobolus from "@/public/stills/discobolus.webp";
import muse from "@/public/stills/muse.webp";
import paintings from "@/public/stills/paintings.webp";
import thinker from "@/public/stills/thinker.webp";

/** Photographs taken inside the landing page's own museum. `at`: the part that stays in view when they're cropped. */
const STILLS = {
  discobolus: { src: discobolus, name: "Discobolus", by: "Roman, after Myron", at: "42% 52%" },
  thinker: { src: thinker, name: "The Thinker", by: "Auguste Rodin", at: "0% 46%" },
  muse: { src: muse, name: "Terpsichore", by: "Antonio Canova, 1816", at: "50% 38%" },
  paintings: { src: paintings, name: "The painting wall", by: "On the way to the curator's room", at: "78% 45%" },
} satisfies Record<string, { src: StaticImageData; name: string; by: string; at: string }>;

/**
 * A page with one thing to fill in: the form on the left, a view into the museum beside it.
 * On phones the view is a strip above the title, short enough that the form still opens on the
 * first screen. `aside` lies over the view's foot (and follows the form on phones), in place of its caption.
 */
export default function SplitPage({
  title,
  lede,
  still,
  aside,
  children,
}: {
  title: ReactNode;
  lede?: ReactNode;
  still: keyof typeof STILLS;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const { src, name, by, at } = STILLS[still];
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="order-2 flex flex-col justify-center px-5 pb-16 pt-7 md:px-10 lg:order-none lg:items-center lg:py-14">
        <div className="mx-auto w-full max-w-[26rem]">
          <h1 className="headline text-bone" style={{ fontSize: "clamp(2.5rem, 4.6vw, 3.75rem)" }}>
            {title}
          </h1>
          {lede ? <p className="mt-4 text-base leading-relaxed text-ash">{lede}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="contents lg:sticky lg:top-(--header-h) lg:block lg:h-[calc(100dvh-var(--header-h))] lg:self-start">
        <div className="relative order-1 h-32 overflow-hidden sm:h-44 lg:absolute lg:inset-0 lg:h-auto">
          <Image
            src={src}
            alt=""
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 64rem) 50vw, 100vw"
            className="object-cover"
            style={{ objectPosition: at }}
          />
          <div aria-hidden className="absolute inset-0 bg-linear-to-t from-ink via-ink/20 to-transparent lg:via-transparent" />
        </div>
        {aside ? (
          <div className="order-3 px-5 pb-16 md:px-10 lg:absolute lg:inset-x-0 lg:bottom-0 lg:p-8 xl:p-10">
            <div className="mx-auto w-full max-w-[26rem] lg:max-w-none">{aside}</div>
          </div>
        ) : (
          <p className="absolute bottom-8 left-8 hidden text-note text-ash lg:block xl:bottom-10 xl:left-10">
            <span className="block font-display text-xl leading-tight text-bone">{name}</span>
            {by}
          </p>
        )}
      </div>
    </div>
  );
}
