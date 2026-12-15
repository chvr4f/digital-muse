import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Talk to a curator" };

export default function ContactPage() {
  return (
    <PlaceholderPage label="Talk to a human curator" title="A person, not a form.">
      <Lede>Tell us about your work and the museum you have in mind. A curator will write back.</Lede>
      <Actions>
        <a href={`mailto:${CONTACT_EMAIL}`} className="btn-primary">
          Write to a Curator
        </a>
        <Link href="/" className="btn-ghost">
          Back to the Museum
        </Link>
      </Actions>
      <p className="mt-10 text-[0.6875rem] uppercase tracking-[0.3em] text-bone/40">{CONTACT_EMAIL}</p>
    </PlaceholderPage>
  );
}
