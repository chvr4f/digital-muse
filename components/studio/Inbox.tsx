"use client";

import { useState, type ReactNode } from "react";
import type { Result } from "@/lib/actions";
import { fullDate, relativeDate } from "@/lib/relativeDate";
import { FormNotice } from "@/components/auth/fields";
import { Initial } from "@/components/museum/GuestbookPanel";
import Confirm from "./Confirm";
import { Badge, textButton } from "./ui";

export type LetterStatus = "new" | "read" | "answered" | "archived";

/** Something a visitor wrote, with their address to answer at. */
export type Letter = {
  id: string;
  status: LetterStatus;
  created_at: string;
  name: string;
  email: string;
  message: string;
  /** What it's about, under the name. */
  about: ReactNode;
  /** The subject line of the reply. */
  subject: string;
  /** After the address, when it's open. */
  aside?: ReactNode;
};

/** A reply in their own mail program, with what they're answering quoted under it. */
function replyHref(e: Letter) {
  const quoted = e.message
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const body = `Dear ${e.name},\n\n\n\n${quoted}\n`;
  return `mailto:${encodeURIComponent(e.email).replace("%40", "@")}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(body)}`;
}

/** Letters, newest first. Opening one marks it read; replying marks it answered. */
export default function Inbox({
  initial,
  archive,
  noun,
  offline,
  onFile,
  onDelete,
}: {
  initial: Letter[];
  archive: boolean;
  /** What one of them is called: "enquiry", "letter". */
  noun: string;
  /** Said when the server can't be reached. */
  offline: string;
  onFile: (input: { id: string; status: LetterStatus }) => Promise<Result>;
  onDelete: (id: string) => Promise<Result>;
}) {
  const [list, setList] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);

  /** Shows the new status at once, and puts the old one back if it couldn't be saved. */
  const file = async (e: Letter, status: LetterStatus) => {
    if (e.status === status) return;
    setNotice(null);
    const before = list;
    const leaves = archive ? status !== "archived" : status === "archived";
    setList((all) => (leaves ? all.filter((x) => x.id !== e.id) : all.map((x) => (x.id === e.id ? { ...x, status } : x))));
    const result = await onFile({ id: e.id, status }).catch(() => null);
    if (result?.ok) return;
    setList(before);
    setNotice(result?.error ?? offline);
  };

  const toggle = (e: Letter) => {
    const opening = open !== e.id;
    setOpen(opening ? e.id : null);
    if (opening && e.status === "new") void file(e, "read");
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    const result = await onDelete(deleting.id).catch(() => null);
    setBusy(false);
    setDeleting(null);
    if (!result?.ok) return setNotice(result?.error ?? offline);
    setList((all) => all.filter((x) => x.id !== deleting.id));
  };

  return (
    <div className="flex flex-col gap-6">
      <FormNotice>{notice}</FormNotice>
      {list.length ? (
        <ol className="flex flex-col divide-y divide-bone/10 border-y border-bone/10">
          {list.map((e) => {
            const isOpen = open === e.id;
            return (
              <li key={e.id}>
                <h2>
                  <button
                    type="button"
                    onClick={() => toggle(e)}
                    aria-expanded={isOpen}
                    aria-controls={`letter-${e.id}`}
                    className="group flex w-full items-start gap-4 py-5 text-left"
                  >
                    <Initial name={e.name} src={null} size="h-9 w-9" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className={`text-sm transition-colors group-hover:text-bone ${e.status === "new" ? "text-bone" : "font-light text-bone/75"}`}>
                          {e.name}
                        </span>
                        {e.status === "new" ? <Badge tone="open">New</Badge> : e.status === "answered" ? <Badge tone="muted">Answered</Badge> : null}
                      </span>
                      <span className="mt-1 block text-[0.8125rem] font-light text-bone/55">
                        {e.about}
                      </span>
                      {isOpen ? null : <span className="mt-1 block truncate text-[0.8125rem] font-light text-bone/40">{e.message}</span>}
                    </span>
                    <time
                      dateTime={e.created_at}
                      title={fullDate(e.created_at)}
                      suppressHydrationWarning
                      className="shrink-0 pt-0.5 text-[0.75rem] font-light text-bone/40"
                    >
                      {relativeDate(e.created_at)}
                    </time>
                  </button>
                </h2>
                <div id={`letter-${e.id}`} hidden={!isOpen} className="pb-7 sm:pl-13">
                  <p className="max-w-2xl whitespace-pre-line break-words text-[0.9375rem] font-light leading-relaxed text-bone/85">{e.message}</p>
                  <p className="mt-4 text-[0.8125rem] font-light text-bone/50">
                    From <span className="select-all break-all text-bone/75">{e.email}</span>
                    {e.aside ? <> · {e.aside}</> : null}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
                    <a href={replyHref(e)} onClick={() => void file(e, "answered")} className="btn-primary btn-compact">
                      Reply by email
                    </a>
                    {archive ? (
                      <button type="button" onClick={() => file(e, "read")} className={textButton}>
                        Back to the inbox
                      </button>
                    ) : (
                      <>
                        <button type="button" onClick={() => file(e, e.status === "answered" ? "read" : "answered")} className={textButton}>
                          {e.status === "answered" ? "Not answered yet" : "Mark answered"}
                        </button>
                        <button type="button" onClick={() => file(e, "archived")} className={textButton}>
                          Archive
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => setDeleting(e)} className={`${textButton} text-ember hover:text-ember/70`}>
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="border-t border-bone/10 pt-5 text-sm font-light text-bone/50">
          {archive ? "Nothing left in the archive." : "All answered. The inbox is empty."}
        </p>
      )}

      <Confirm
        open={deleting !== null}
        title={`Delete this ${noun}?`}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      >
        What {deleting?.name} wrote, and their address, are deleted for good. To keep them out of sight, archive it instead.
      </Confirm>
    </div>
  );
}
