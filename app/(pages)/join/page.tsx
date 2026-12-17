import type { Metadata } from "next";
import Link from "next/link";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import JoinForm from "@/components/auth/JoinForm";
import { signupHref } from "@/lib/plans";
import { safeNext } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Join as a collector" };

/** Visitors' accounts: admire pieces, sign guestbooks, follow artists. No museum of their own. */
export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { next } = await searchParams;
  const target = typeof next === "string" ? safeNext(next, "/me") : undefined;

  return (
    <PlaceholderPage
      label="Collectors' entrance"
      title={
        <>
          Keep the work
          <br />
          <span className="italic">that stays with you.</span>
        </>
      }
    >
      <Lede>Admire pieces, sign the guestbooks and follow the artists you want to see more of. Free, and no museum needed.</Lede>
      <div className="mt-12 w-full max-w-sm">
        <JoinForm
          next={target}
          footer={
            <p className="text-center text-[0.8125rem] font-light leading-relaxed text-bone/55">
              Already a member?{" "}
              <Link href={target ? `/login?next=${encodeURIComponent(target)}` : "/login"} className="nav-link text-bone transition-colors hover:text-gilt">
                Sign in
              </Link>
              <br />
              An artist?{" "}
              <Link href={signupHref("resident")} className="nav-link text-bone transition-colors hover:text-gilt">
                Start your museum
              </Link>
            </p>
          }
        />
      </div>
    </PlaceholderPage>
  );
}
