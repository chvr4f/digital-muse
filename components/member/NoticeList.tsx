import type { ReactNode } from "react";
import Link from "next/link";
import { fullDate, relativeDate } from "@/lib/relativeDate";
import type { Notice } from "@/lib/notices";
import AdmireMark from "@/components/museum/AdmireMark";
import { Initial } from "@/components/museum/GuestbookPanel";

const strong = "font-normal text-bone";

/** What happened, in a sentence. */
function sentence(n: Notice): ReactNode {
  const who = n.actor?.name;
  switch (n.kind) {
    case "new_follower":
      return (
        <>
          <span className={strong}>{who ?? "Someone"}</span> started following you.
        </>
      );
    case "new_guestbook":
      return (
        <>
          <span className={strong}>{who ?? "A visitor"}</span>{" "}
          {n.waiting ? "signed your guestbook as a guest. It waits for you to let it in." : "signed your guestbook."}
        </>
      );
    case "new_enquiry":
      return (
        <>
          <span className={strong}>{who ?? "A visitor"}</span> wrote to you
          {n.subject ? (
            <>
              {" "}
              about <span className="italic text-bone">{n.subject}</span>
            </>
          ) : null}
          .
        </>
      );
    case "new_admire":
      return n.count > 1 ? (
        <>
          <span className={strong}>{n.count} people</span> admired <span className="italic text-bone">{n.subject}</span>
          {n.today ? " today" : ""}.
        </>
      ) : (
        <>
          <span className={strong}>{who ?? "Someone"}</span> admired <span className="italic text-bone">{n.subject}</span>.
        </>
      );
    case "new_room":
      return (
        <>
          <span className={strong}>{who ?? "An artist you follow"}</span> opened a new room
          {n.subject ? (
            <>
              : <span className="italic text-bone">{n.subject}</span>
            </>
          ) : null}
          .
        </>
      );
  }
}

function Mark({ notice }: { notice: Notice }) {
  if (notice.kind === "new_admire" && notice.count > 1) {
    return (
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gilt/35 text-gilt">
        <AdmireMark filled />
      </span>
    );
  }
  return <Initial name={notice.actor?.name ?? "·"} src={notice.actor?.avatarUrl ?? null} />;
}

/**
 * Notifications, newest first: who, what, when, and a way to it when there is one.
 * New ones (unread when the list was fetched) carry a gilt dot.
 */
export default function NoticeList({ notices, onNavigate }: { notices: Notice[]; onNavigate?: () => void }) {
  return (
    <ol className="flex flex-col">
      {notices.map((n) => {
        const body = (
          <>
            <Mark notice={n} />
            <span className="min-w-0 flex-1">
              <span className="block text-[0.8125rem] font-light leading-relaxed text-bone/70">
                {n.unread ? <span className="sr-only">New: </span> : null}
                {sentence(n)}
              </span>
              {n.excerpt ? (
                <span className="mt-1 block truncate text-[0.8125rem] font-light italic text-bone/50">“{n.excerpt}”</span>
              ) : null}
              <time
                dateTime={n.at}
                title={fullDate(n.at)}
                suppressHydrationWarning
                className="mt-1 block text-[0.6875rem] font-light text-bone/40"
              >
                {relativeDate(n.at)}
              </time>
            </span>
            <span
              aria-hidden
              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.unread ? "bg-gilt" : "bg-transparent"}`}
            />
          </>
        );
        const row = "flex items-start gap-3 py-3.5";
        return (
          <li key={n.id} className="border-b border-bone/8 last:border-b-0">
            {n.href ? (
              <Link
                href={n.href}
                onClick={onNavigate}
                className={`${row} -mx-2 rounded-sm px-2 transition-colors hover:bg-bone/[0.04] focus-visible:bg-bone/[0.04]`}
              >
                {body}
              </Link>
            ) : (
              <div className={row}>{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
