import type { Metadata } from "next";
import Link from "next/link";
import { textLink } from "@/components/auth/fields";
import JoinForm from "@/components/auth/JoinForm";
import SplitPage from "@/components/ui/SplitPage";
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
    <SplitPage
      title="Keep the work that stays with you."
      lede="Admire pieces, sign the guestbooks and follow the artists you want to see more of. Free, and no museum needed."
      still="paintings"
    >
      <JoinForm
        next={target}
        footer={
          <p className="text-ui leading-relaxed text-ash">
            Already a member?{" "}
            <Link href={target ? `/login?next=${encodeURIComponent(target)}` : "/login"} className={textLink}>
              Sign in
            </Link>
            <br />
            An artist?{" "}
            <Link href={signupHref("resident")} className={textLink}>
              Start your museum
            </Link>
          </p>
        }
      />
    </SplitPage>
  );
}
