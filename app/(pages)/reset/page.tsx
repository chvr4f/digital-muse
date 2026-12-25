import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Actions, Lede } from "@/components/ui/PlaceholderPage";
import ResetForm from "@/components/auth/ResetForm";
import { cameByEmailLink, getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

/** Where the emailed link lands, by way of /auth/callback, which has just signed its reader in. */
export default async function ResetPage() {
  const user = await getCurrentUser();
  if (!user || !(await cameByEmailLink())) {
    return (
      <PlaceholderPage label="Members' entrance" title="That link has expired.">
        <Lede>Links to choose a new password work once, for an hour. Ask for a fresh one and it&apos;ll be with you in a minute.</Lede>
        <Actions>
          <Link href="/forgot" className="btn-primary">
            Send a new link
          </Link>
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
        </Actions>
      </PlaceholderPage>
    );
  }
  return (
    <PlaceholderPage label="Members' entrance" title="Cut a new key.">
      <Lede>
        Choose a new password for <span className="text-bone/85">{user.email}</span>. Any other device signed in to your account
        will be signed out.
      </Lede>
      <div className="mt-10 w-full max-w-sm">
        <ResetForm email={user.email ?? ""} />
      </div>
    </PlaceholderPage>
  );
}
