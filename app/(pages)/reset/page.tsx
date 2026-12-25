import type { Metadata } from "next";
import Link from "next/link";
import ResetForm from "@/components/auth/ResetForm";
import SplitPage from "@/components/ui/SplitPage";
import { cameByEmailLink, getCurrentUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

/** Where the emailed link lands, by way of /auth/callback, which has just signed its reader in. */
export default async function ResetPage() {
  const user = await getCurrentUser();
  if (!user || !(await cameByEmailLink())) {
    return (
      <SplitPage
        title="That link has expired."
        lede="Links to choose a new password work once, for an hour. Ask for a fresh one and it'll be with you in a minute."
        still="thinker"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/forgot" className="btn-primary">
            Send a new link
          </Link>
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
        </div>
      </SplitPage>
    );
  }
  return (
    <SplitPage
      title="Cut a new key."
      lede={
        <>
          Choose a new password for <span className="break-words text-bone">{user.email}</span>. Any other device signed in to your
          account will be signed out.
        </>
      }
      still="thinker"
    >
      <ResetForm email={user.email ?? ""} />
    </SplitPage>
  );
}
