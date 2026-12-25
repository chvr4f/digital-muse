"use client";

import Link from "next/link";
import { deleteEnquiry, setEnquiryStatus } from "@/app/studio/actions";
import type { StudioEnquiry } from "@/app/studio/types";
import Inbox, { type Letter } from "./Inbox";

/** What visitors wrote to the artist, about a piece or the museum. */
export default function EnquiryInbox({ initial, museumName, archive }: { initial: StudioEnquiry[]; museumName: string; archive: boolean }) {
  const letters = initial.map(
    (e): Letter => ({
      ...e,
      about: e.artwork_title ? (
        <>
          About <span className="italic text-bone/75">{e.artwork_title}</span>
        </>
      ) : (
        "A message to you"
      ),
      subject: e.artwork_title ? `${e.artwork_title}, at ${museumName}` : `Your message to ${museumName}`,
      aside: e.artwork_id ? (
        <Link href={`/studio/artworks?edit=${e.artwork_id}`} className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
          See the piece
        </Link>
      ) : null,
    }),
  );
  return (
    <Inbox
      initial={letters}
      archive={archive}
      noun="enquiry"
      offline="Couldn't reach the studio. Check your connection and try again."
      onFile={setEnquiryStatus}
      onDelete={deleteEnquiry}
    />
  );
}
