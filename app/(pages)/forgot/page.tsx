import type { Metadata } from "next";
import PlaceholderPage, { Lede } from "@/components/ui/PlaceholderPage";
import ForgotForm from "@/components/auth/ForgotForm";

export const metadata: Metadata = { title: "Forgotten password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <PlaceholderPage label="Members' entrance" title="Lost your key?">
      <Lede>Tell us your email and we&apos;ll send a link to choose a new password.</Lede>
      <div className="mt-10 w-full max-w-sm">
        <ForgotForm />
      </div>
    </PlaceholderPage>
  );
}
