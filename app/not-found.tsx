import type { Metadata } from "next";
import Link from "next/link";
import QuietPage from "@/components/ui/QuietPage";
import { DEMO_PATH } from "@/lib/demo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <QuietPage
      label="Page not found"
      title="Nothing hangs here."
      actions={
        <>
          <Link href="/" className="btn-primary">
            Back to Muse
          </Link>
          <Link href={DEMO_PATH} className="btn-ghost">
            Walk the demo
          </Link>
        </>
      }
    >
      <p>The page may have moved, or the address has a slip in it. Check the link, or start again from the entrance.</p>
    </QuietPage>
  );
}
