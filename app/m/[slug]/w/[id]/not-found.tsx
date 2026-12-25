import Link from "next/link";
import QuietPage from "@/components/ui/QuietPage";

export default function WorkNotFound() {
  return (
    <QuietPage
      title="This work isn't on show."
      actions={
        <Link href="/" className="btn-ghost">
          Visit Muse
        </Link>
      }
    >
      <p>It may have come off the wall, or its museum may be closed for now.</p>
    </QuietPage>
  );
}
