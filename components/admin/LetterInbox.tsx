"use client";

import { deleteLetter, fileLetter } from "@/app/admin/actions";
import type { MuseLetter } from "@/app/admin/data";
import Inbox, { type Letter } from "@/components/studio/Inbox";
import { topicLabel } from "@/lib/contact";

/** Letters to Muse, for its moderators. */
export default function LetterInbox({ initial, archive }: { initial: MuseLetter[]; archive: boolean }) {
  const letters = initial.map(
    (l): Letter => ({
      ...l,
      about: topicLabel(l.topic),
      subject: "Your letter to Muse",
      aside: l.user_id ? "a member" : null,
    }),
  );
  return (
    <Inbox
      initial={letters}
      archive={archive}
      noun="letter"
      offline="Couldn't reach Muse. Check your connection and try again."
      onFile={fileLetter}
      onDelete={deleteLetter}
    />
  );
}
