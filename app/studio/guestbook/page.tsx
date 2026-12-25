import type { Metadata } from "next";
import Link from "next/link";
import GuestbookList from "@/components/studio/GuestbookList";
import { PageHeader } from "@/components/studio/ui";
import { getStudio, getStudioGuestbook } from "../data";

export const metadata: Metadata = { title: "Guestbook" };

export default async function GuestbookPage() {
  const { museum } = await getStudio("/studio/guestbook");
  const book = await getStudioGuestbook(museum.id);

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Studio · Guestbook"
        title="Guestbook"
        lede="What visitors wrote on the last wall of your museum, newest first. Hide an entry and it leaves the museum; show it again whenever you like."
        actions={
          museum.is_published ? (
            <Link href={`/m/${museum.slug}?intent=guestbook`} className="btn-ghost btn-compact">
              See it in the museum
            </Link>
          ) : null
        }
      />
      <GuestbookList
        initial={book}
        published={museum.is_published}
        guestsSign={museum.guest_signatures}
        museumUrl={`/m/${museum.slug}`}
      />
    </div>
  );
}
