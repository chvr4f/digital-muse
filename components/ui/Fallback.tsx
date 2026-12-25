"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image, { type StaticImageData } from "next/image";
import corridor from "@/public/stills/corridor.webp";
import curator from "@/public/stills/curator.webp";
import discobolus from "@/public/stills/discobolus.webp";
import lobby from "@/public/stills/lobby.webp";
import paintings from "@/public/stills/wall.webp";
import store from "@/public/stills/store.webp";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { DEMO_PATH } from "@/lib/demo";
import { CTA, sectionCopy } from "@/lib/landingCopy";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";
import Pricing from "./Pricing";
import SiteFooter from "./SiteFooter";

/** Each room as the walk shows it. */
const VIEWS: Partial<Record<SectionId, StaticImageData>> = {
  space: lobby,
  exhibitions: corridor,
  work: paintings,
  curator,
  store,
};

function Title({ id, as: Tag = "h2", size }: { id: SectionId; as?: "h1" | "h2"; size: string }) {
  const { label, title, italic } = sectionCopy(id);
  return (
    <>
      <p className="mb-3 font-display text-2xl leading-tight text-gilt-bright">{label}</p>
      <Tag id={`${id}-heading`} className="headline text-bone" style={{ fontSize: size }}>
        {title.map((line, i) => (
          <span key={line} className={`block ${i === italic ? "italic" : ""}`}>
            {line}{" "}
          </span>
        ))}
      </Tag>
    </>
  );
}

function Section({ id, className = "", children }: { id: SectionId; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`mx-auto max-w-[96rem] scroll-mt-(--header-h) px-5 md:px-10 xl:px-12 ${className}`}>
      {children}
    </section>
  );
}

/**
 * Graceful degradation when WebGL is unavailable: the same words as the walk
 * (lib/landingCopy.ts) beside photographs of its rooms, as a page that simply scrolls.
 */
export default function Fallback() {
  return (
    <div className="relative isolate">
      <Section
        id="welcome"
        className="grid items-center gap-10 pb-16 pt-[calc(var(--header-h)+2.5rem)] lg:min-h-svh lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16"
      >
        <div className="max-w-2xl">
          <Title id="welcome" as="h1" size="clamp(2.5rem, 6vw, 5.5rem)" />
          <p className="landing-copy mt-6 max-w-[34rem]">{sectionCopy("welcome").body}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link href={signupHref()} className="btn-primary justify-center">
              {CTA.start}
            </Link>
            <Link href={DEMO_PATH} className="btn-ghost justify-center">
              {CTA.demo}
            </Link>
          </div>
          <p className="mt-5 text-copy text-bone/85">{FREE_TIER_LINE}</p>
          <p className="mt-10 max-w-md border-t border-bone/12 pt-5 text-copy leading-relaxed text-ash">
            This browser can&rsquo;t show the 3D museum, so here is the plain page. Try another browser or device to walk
            the rooms.
          </p>
        </div>
        <Image
          src={discobolus}
          alt="The Discobolus under a skylight, in the museum's first room."
          preload
          placeholder="blur"
          sizes="(min-width: 64rem) 44vw, 100vw"
          className="aspect-[4/3] w-full rounded-md object-cover lg:aspect-auto lg:h-[calc(100svh-var(--header-h)-5rem)] lg:max-h-[48rem]"
        />
      </Section>

      {SECTIONS.slice(1, -1).map(({ id }, i) => {
        const view = VIEWS[id];
        return view ? (
          <Section key={id} id={id} className="py-12 md:py-20">
            <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-14">
              <Image
                src={view}
                alt=""
                placeholder="blur"
                sizes="(min-width: 64rem) 55vw, 100vw"
                className={`w-full rounded-md lg:col-span-7 ${i % 2 ? "lg:order-last" : ""}`}
              />
              <div className="lg:col-span-5">
                <Title id={id} size="clamp(2.1rem, 3.6vw, 3.4rem)" />
                <p className="landing-copy mt-5 max-w-[34rem]">{sectionCopy(id).body}</p>
              </div>
            </div>
          </Section>
        ) : (
          <Section key={id} id={id} className="py-16 md:py-24">
            <div className="mx-auto max-w-5xl">
              <div className="mb-8 text-center">
                <Title id={id} size="clamp(2.1rem, 4.5vw, 3.8rem)" />
              </div>
              <Pricing />
            </div>
          </Section>
        );
      })}

      <Section id="doors" className="flex flex-col items-center py-20 text-center md:py-32">
        <Title id="doors" size="clamp(2.4rem, 6vw, 5rem)" />
        <Link href={signupHref()} className="btn-primary mt-10">
          {CTA.start}
        </Link>
        <p className="mt-4 text-copy text-bone/85">{FREE_TIER_LINE}</p>
        <Link href="/contact" className="nav-link mt-4 text-copy text-bone underline decoration-bone/40 underline-offset-4">
          {CTA.curator}
        </Link>
      </Section>
      <SiteFooter />
    </div>
  );
}
