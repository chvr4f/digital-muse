import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/ui/JsonLd";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";
import Questions from "@/components/ui/Questions";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Help",
  description: "How to visit a Muse museum, how to open one of your own, what the plans hold and what happens to your data.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  return (
    <PlaceholderPage label="Help" title="The information desk.">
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
      <Lede>What visitors and artists ask first.</Lede>
      {FAQ.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="mt-16 w-full scroll-mt-10">
          <h2 id={`${group.id}-title`} className="museum-label mb-5 text-left">
            {group.title}
          </h2>
          <Questions questions={group.questions} />
        </section>
      ))}
      <p className="mt-20 font-display text-2xl font-light text-bone">Not here?</p>
      <Actions className="mt-7">
        <Link href="/contact" className="btn-primary">
          Write to us
        </Link>
      </Actions>
    </PlaceholderPage>
  );
}
