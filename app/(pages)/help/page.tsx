import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/ui/JsonLd";
import { PageBody, PageTitle } from "@/components/ui/PageBody";
import Questions from "@/components/ui/Questions";
import SectionNav from "@/components/ui/SectionNav";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Help",
  description: "How to visit a Muse museum, how to open one of your own, what the plans hold and what happens to your data.",
  alternates: { canonical: "/help" },
};

const SECTIONS = FAQ.map(({ id, title }) => ({ id, label: title }));

export default function HelpPage() {
  return (
    <PageBody>
      <JsonLd
        data={{
          "@type": "FAQPage",
          mainEntity: FAQ.flatMap((group) => group.questions).map(({ q, a }) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        }}
      />
      <PageTitle title="The information desk" lede="What visitors and artists ask first." />
      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[12rem_minmax(0,44rem)] lg:gap-16">
        <SectionNav sections={SECTIONS} label="Topics" />
        <div className="flex flex-col gap-14">
          {FAQ.map((group) => (
            <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-[calc(var(--header-h)+1.5rem)]">
              <h2 id={`${group.id}-title`} className="mb-4 font-display text-[1.75rem] leading-tight text-bone">
                {group.title}
              </h2>
              <Questions questions={group.questions} />
            </section>
          ))}
          <section className="flex flex-col gap-5 rounded-md border border-bone/12 bg-plaque p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
            <div>
              <h2 className="font-display text-2xl text-bone">Not here?</h2>
              <p className="mt-1 text-copy text-ash">Write to us. A person reads every letter.</p>
            </div>
            <Link href="/contact" className="btn-primary shrink-0">
              Write to us
            </Link>
          </section>
        </div>
      </div>
    </PageBody>
  );
}
