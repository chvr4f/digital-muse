import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";

export const metadata: Metadata = { title: "Privacy policy" };

// TODO: replace with the real privacy policy before launch.
export default function PrivacyPage() {
  return (
    <PlaceholderPage
      label="Privacy policy"
      title={
        <>
          Your privacy,
          <br />
          <span className="italic">in plain words.</span>
        </>
      }
    >
      <Lede>
        We are writing a privacy policy that says what we collect, why, and how to have it removed. It will
        hang here before the doors open to the public. Questions until then? A curator will answer.
      </Lede>
      <Actions>
        <Link href="/contact" className="btn-ghost">
          Talk to a Human Curator
        </Link>
      </Actions>
    </PlaceholderPage>
  );
}
