import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";
import { signupHref } from "@/lib/plans";

export const metadata: Metadata = { title: "Demo exhibition" };

// Placeholder until the demo exhibition exists.
export default function DemoPage() {
  return (
    <PlaceholderPage
      label="Demo exhibition"
      title={
        <>
          The demo wing
          <br />
          <span className="italic">is being hung.</span>
        </>
      }
    >
      <Lede>
        A full sample museum is on its way. Until it opens, walk the halls behind this site — from the
        lobby to the rotunda.
      </Lede>
      <Actions>
        <Link href="/" className="btn-primary">
          Walk the Museum
        </Link>
        <Link href={signupHref()} className="btn-ghost">
          Start Your Museum
        </Link>
      </Actions>
    </PlaceholderPage>
  );
}
