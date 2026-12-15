import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";

export const metadata: Metadata = { title: "Terms of service" };

// TODO: replace with the real terms of service before launch.
export default function TermsPage() {
  return (
    <PlaceholderPage
      label="Terms of service"
      title={
        <>
          The house rules
          <br />
          <span className="italic">are being written.</span>
        </>
      }
    >
      <Lede>
        Muse is still being built. Our full terms of service will hang here before the doors open to the
        public. Questions until then? A curator will answer.
      </Lede>
      <Actions>
        <Link href="/contact" className="btn-ghost">
          Talk to a Human Curator
        </Link>
      </Actions>
    </PlaceholderPage>
  );
}
