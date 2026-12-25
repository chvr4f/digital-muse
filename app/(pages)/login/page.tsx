import type { Metadata } from "next";
import PlaceholderPage from "@/components/ui/PlaceholderPage";
import LoginForm from "@/components/auth/LoginForm";
import { FormNotice } from "@/components/auth/fields";
import { safeNext } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Login", robots: { index: false } };

/** Messages for the ?error= and ?notice= values that /auth/callback sends back here. */
const ERRORS: Record<string, string> = {
  link: "That link has expired or was already used. Sign in, or ask for a new one by signing in again.",
  oauth: "Google sign-in didn't finish. Try again, or use your email.",
};
const NOTICES: Record<string, string> = {
  confirmed: "Your email is confirmed. Sign in to open your museum.",
  closed: "Your account is closed, and everything in it has been removed. Thank you for your time here.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { next, error, notice } = await searchParams;
  const target = typeof next === "string" ? safeNext(next) : undefined;
  const errorText = typeof error === "string" ? ERRORS[error] : undefined;
  const noticeText = typeof notice === "string" ? NOTICES[notice] : undefined;

  return (
    <PlaceholderPage label="Members' entrance" title="Welcome back.">
      {errorText || noticeText ? (
        <div className="mb-8 w-full max-w-sm text-left">
          <FormNotice tone={errorText ? "error" : "info"}>{errorText ?? noticeText}</FormNotice>
        </div>
      ) : null}
      <div className="w-full max-w-sm">
        <LoginForm next={target} />
      </div>
    </PlaceholderPage>
  );
}
