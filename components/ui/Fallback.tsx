"use client";

import Link from "next/link";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { DEMO_PATH } from "@/lib/demo";
import { CTA, sectionCopy } from "@/lib/landingCopy";
import { FREE_TIER_LINE, signupHref } from "@/lib/plans";
import Pricing from "./Pricing";
import SiteFooter from "./SiteFooter";

function Title({ id, as: Tag = "h2", size }: { id: SectionId; as?: "h1" | "h2"; size: string }) {
  const { label, title, italic } = sectionCopy(id);
  return (
    <>
      <p className="museum-label mb-6">{label}</p>
      <Tag id={`${id}-heading`} className="headline text-bone" style={{ fontSize: size }}>
        {title.map((line, i) => (
          <span key={line} className={`block ${i === italic ? "italic" : ""}`}>
            {line}
          </span>
        ))}
      </Tag>
    </>
  );
}

/**
 * Graceful degradation when WebGL is unavailable: the same words as the walk
 * (lib/landingCopy.ts), as a quiet page that simply scrolls. The fixed backdrop
 * suggests the skylight with pure CSS gradients.
 */
export default function Fallback() {
  return (
    <div className="relative isolate">
      <div className="skylight fixed inset-0 -z-10" />

      <section
        id="welcome"
        aria-labelledby="welcome-heading"
        className="flex min-h-screen flex-col items-center justify-center px-6 pb-16 pt-28 text-center"
      >
        <Title id="welcome" as="h1" size="clamp(2.4rem, 7.5vw, 6.5rem)" />
        <p className="landing-copy mt-7 max-w-[34rem]">{sectionCopy("welcome").body}</p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
          <Link href={signupHref()} className="btn-primary">
            {CTA.start}
          </Link>
          <Link href={DEMO_PATH} className="btn-ghost">
            {CTA.demo}
          </Link>
        </div>
        <p className="mt-5 text-[0.9375rem] text-bone/85">{FREE_TIER_LINE}</p>
        <p className="mt-12 max-w-md text-sm leading-relaxed text-bone/75">
          This browser can&rsquo;t show the 3D museum, so here is the plain page. Try another browser or device to walk
          the rooms.
        </p>
      </section>

      {SECTIONS.slice(1, -1).map(({ id }) =>
        id === "membership" ? (
          <section key={id} id={id} aria-labelledby={`${id}-heading`} className="mx-auto max-w-5xl scroll-mt-16 px-6 py-24">
            <div className="mb-10 text-center">
              <Title id={id} size="clamp(2rem, 4.5vw, 3.8rem)" />
            </div>
            <Pricing />
          </section>
        ) : (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className="mx-auto max-w-2xl scroll-mt-16 px-6 py-24 text-center"
          >
            <Title id={id} size="clamp(2rem, 4.5vw, 3.8rem)" />
            <div className="gilt-rule mx-auto my-8 w-24" />
            <p className="landing-copy">{sectionCopy(id).body}</p>
          </section>
        ),
      )}

      <section id="doors" aria-labelledby="doors-heading" className="flex flex-col items-center px-6 pb-28 pt-16 text-center">
        <Title id="doors" size="clamp(2.4rem, 6vw, 5rem)" />
        <Link href={signupHref()} className="btn-primary mt-12">
          {CTA.start}
        </Link>
        <p className="mt-4 text-[0.9375rem] text-bone/85">{FREE_TIER_LINE}</p>
        <Link href="/contact" className="nav-link mt-4 text-[0.9375rem] text-bone underline decoration-bone/40 underline-offset-4">
          {CTA.curator}
        </Link>
      </section>
      <SiteFooter className="border-t border-bone/10 px-6 py-8" />
    </div>
  );
}
