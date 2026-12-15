import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";
import { signupHref } from "@/lib/plans";

export const metadata: Metadata = { title: "Login" };

// Placeholder until accounts exist.
export default function LoginPage() {
  return (
    <PlaceholderPage label="Members' entrance" title="Welcome back.">
      <Lede>Member accounts open soon. Starting fresh? Your first room is free.</Lede>
      <Actions>
        <Link href={signupHref("resident")} className="btn-primary">
          Start Your Museum
        </Link>
        <Link href="/" className="btn-ghost">
          Back to the Museum
        </Link>
      </Actions>
    </PlaceholderPage>
  );
}
