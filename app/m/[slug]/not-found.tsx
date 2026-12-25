import Link from "next/link";
import QuietPage from "@/components/ui/QuietPage";

export default function MuseumNotFound() {
  return (
    <QuietPage
      title="This museum isn't open."
      actions={
        <Link href="/" className="btn-ghost">
          Visit Muse
        </Link>
      }
    >
      <p>It may be closed for now, or its address may have changed. Check the link with the artist who sent it.</p>
    </QuietPage>
  );
}
