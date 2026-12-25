import type { Metadata } from "next";
import Link from "next/link";
import SplitPage from "@/components/ui/SplitPage";

export const metadata: Metadata = { title: "Terms of service" };

// TODO: replace with the real terms of service before launch.
export default function TermsPage() {
  return (
    <SplitPage
      title="The house rules are being written."
      lede="Muse is still being built. Our full terms of service will hang here before the doors open to the public. Questions until then? A person will answer."
      still="thinker"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/contact" className="btn-primary">
          Write to us
        </Link>
        <Link href="/privacy" className="btn-ghost">
          Privacy
        </Link>
      </div>
    </SplitPage>
  );
}
