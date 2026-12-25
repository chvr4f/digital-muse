import type { Metadata } from "next";
import Link from "next/link";
import LetterInbox from "@/components/admin/LetterInbox";
import { FormNotice } from "@/components/auth/fields";
import { EmptyState, PageHeader } from "@/components/studio/ui";
import { getLetters, requireAdmin } from "../data";

export const metadata: Metadata = { title: "Letters" };

/** What people wrote from the contact page: the desk, and what was put away (`?view=archive`). */
export default async function LettersPage({ searchParams }: PageProps<"/admin/letters">) {
  const [{ view }] = await Promise.all([searchParams, requireAdmin("/admin/letters")]);
  const archive = view === "archive";
  const letters = await getLetters(archive);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Back room"
        title={archive ? "Archive" : "Letters"}
        lede={archive ? "Letters that were put away." : "What people wrote from the contact page. Your reply goes from your own mail."}
        actions={
          <Link href={archive ? "/admin/letters" : "/admin/letters?view=archive"} className="btn-ghost btn-compact">
            {archive ? "Back to the desk" : "Archive"}
          </Link>
        }
      />
      {letters === null ? (
        <FormNotice>Couldn&apos;t read the letters just now. Reload the page to try again.</FormNotice>
      ) : letters.length ? (
        <LetterInbox key={archive ? "archive" : "desk"} initial={letters} archive={archive} />
      ) : (
        <EmptyState title={archive ? "The archive is empty." : "The desk is clear."}>
          {archive ? "Letters you put away wait here." : "New letters from the contact page arrive here."}
        </EmptyState>
      )}
    </div>
  );
}
