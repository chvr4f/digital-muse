import type { Metadata } from "next";
import ForgotForm from "@/components/auth/ForgotForm";
import SplitPage from "@/components/ui/SplitPage";

export const metadata: Metadata = { title: "Forgotten password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <SplitPage title="Lost your key?" lede="Tell us your email and we'll send a link to choose a new password." still="thinker">
      <ForgotForm />
    </SplitPage>
  );
}
