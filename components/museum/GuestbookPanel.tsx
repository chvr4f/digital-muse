"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { FormNotice } from "@/components/auth/fields";
import { fullDate, relativeDate } from "@/lib/relativeDate";
import { GUESTBOOK_MAX, GUEST_NAME_MAX } from "@/lib/limits";
import type { Guestbook } from "./useGuestbook";
import type { GuestbookEntry, MuseumViewer } from "./types";

const smallButton = "text-[0.625rem] uppercase tracking-[0.3em] transition-colors disabled:opacity-40";

/** A member's initial in a gilt ring, or their picture. */
export function Initial({ name, src, size = "h-8 w-8" }: { name: string; src: string | null; size?: string }) {
  return (
    <span
      aria-hidden
      className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full border border-gilt/35 bg-ink font-display text-sm text-gilt`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        name.trim().charAt(0).toUpperCase() || "·"
      )}
    </span>
  );
}

/** One signature: who, when, what they wrote. */
export function EntryText({ entry }: { entry: GuestbookEntry }) {
  return (
    <>
      <p className="flex items-baseline justify-between gap-3">
        <span className="truncate text-sm font-light text-bone/90">{entry.author.name}</span>
        <time
          dateTime={entry.createdAt}
          title={fullDate(entry.createdAt)}
          suppressHydrationWarning
          className="shrink-0 text-[0.6875rem] font-light text-bone/40"
        >
          {relativeDate(entry.createdAt)}
        </time>
      </p>
      <p className="mt-1.5 whitespace-pre-line break-words text-[0.875rem] font-light leading-relaxed text-bone/75">
        {entry.body}
      </p>
    </>
  );
}

/**
 * The guestbook by the last wall: a way to sign it and the latest entries, ten
 * at a time. Members sign as themselves and see their entry at once; guests, where the
 * artist lets them, leave a name and wait to be let in. Members can report an entry; the
 * artist hides entries from the Studio.
 */
export default function GuestbookPanel({
  book,
  viewer,
  closed,
  composing,
  onCompose,
  onSignIn,
  guests,
  onReport,
  reported,
  artistFirstName,
  headingId,
  aside,
}: {
  book: Guestbook;
  viewer: MuseumViewer | null;
  /** A private preview: no one can sign yet. */
  closed: boolean;
  composing: boolean;
  onCompose: (open: boolean) => void;
  onSignIn: () => void;
  /** Visitors without an account may sign too. */
  guests: boolean;
  onReport: (entry: GuestbookEntry) => void;
  reported: ReadonlySet<string>;
  artistFirstName: string;
  headingId: string;
  /** Beside the heading (the drawer's close button). */
  aside?: ReactNode;
}) {
  const [thanks, setThanks] = useState<string | null>(null);
  const isOwner = viewer?.isOwner ?? false;

  const startSigning = () => {
    setThanks(null);
    if (!viewer && !guests) return onSignIn();
    onCompose(true);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-4 px-6 pt-6">
        <div className="flex min-w-0 items-baseline gap-4">
          <h2 id={headingId} className="museum-label">
            Guestbook
          </h2>
          <span className="text-[0.6875rem] font-light text-bone/45 lining-nums">
            {book.total ? `${book.total} ${book.total === 1 ? "signature" : "signatures"}` : null}
          </span>
        </div>
        {aside}
      </div>

      <div className="px-6 pb-5 pt-4">
        {isOwner ? (
          <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">
            Your visitors sign here.{" "}
            <Link href="/studio/guestbook" className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
              Hide entries in the Studio
            </Link>
          </p>
        ) : closed ? (
          <p className="text-[0.8125rem] font-light leading-relaxed text-bone/55">Visitors can sign once the museum opens.</p>
        ) : composing && (viewer || guests) ? (
          <SignForm
            book={book}
            viewerName={viewer?.name ?? null}
            artistFirstName={artistFirstName}
            onCancel={() => onCompose(false)}
            onSignIn={onSignIn}
            onSigned={(trimmed) => {
              onCompose(false);
              const left = trimmed ? " Links and code were left out." : "";
              setThanks(viewer ? `Signed.${left || " Thank you."}` : `Thank you. ${artistFirstName} will see it first, then it goes on the wall.${left}`);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <button type="button" onClick={startSigning} aria-haspopup={viewer || guests ? undefined : "dialog"} className="btn-primary btn-compact self-start">
              Sign the guestbook
            </button>
            <FormNotice tone="info">{thanks}</FormNotice>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-bone/10 px-6">
        {book.entries.length === 0 ? (
          <p className="py-8 text-center font-display text-lg font-light italic text-bone/55">
            {closed || isOwner ? "No one has signed yet." : "Be the first to sign the guestbook."}
          </p>
        ) : (
          <ol aria-labelledby={headingId} className="flex flex-col divide-y divide-bone/10">
            {book.entries.map((entry) => {
              const canReport = viewer !== null && !isOwner && entry.author.id !== viewer.id;
              const done = reported.has(entry.id);
              return (
                <li key={entry.id} className="flex gap-3 py-4">
                  <Initial name={entry.author.name} src={entry.author.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <EntryText entry={entry} />
                    {canReport ? (
                      <button
                        type="button"
                        onClick={() => onReport(entry)}
                        disabled={done}
                        aria-haspopup="dialog"
                        aria-label={done ? `Entry by ${entry.author.name} reported` : `Report the entry by ${entry.author.name}`}
                        className={`${smallButton} mt-2 text-bone/30 hover:text-ember`}
                      >
                        {done ? "Reported" : "Report"}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {book.more || book.loadError ? (
          <div className="flex flex-col items-start gap-3 pb-6 pt-2">
            {book.loadError ? <FormNotice>{book.loadError}</FormNotice> : null}
            <button
              type="button"
              onClick={book.loadMore}
              disabled={book.loadingMore}
              className={`${smallButton} text-gilt hover:text-bone`}
            >
              {book.loadingMore ? "Loading…" : "Show more"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SignForm({
  book,
  viewerName,
  artistFirstName,
  onCancel,
  onSignIn,
  onSigned,
}: {
  book: Guestbook;
  /** Null for a guest, who gives a name instead. */
  viewerName: string | null;
  artistFirstName: string;
  onCancel: () => void;
  onSignIn: () => void;
  onSigned: (trimmed: boolean) => void;
}) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (viewerName === null && !name.trim()) return setError("Add your name first.");
    if (!text.trim()) return setError("Write a few words first.");
    setSending(true);
    setError(null);
    const result = viewerName === null ? await book.signAsGuest({ name, body: text, website }) : await book.sign(text);
    setSending(false);
    if (!result) return setError("Couldn't reach the museum. Check your connection and try again.");
    if (!result.ok) return setError(result.error);
    onSigned(result.trimmed);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      {viewerName === null ? (
        <>
          <p className="text-[0.75rem] font-light leading-relaxed text-bone/55">
            Signing as a guest: {artistFirstName} reads it before it goes on the wall.{" "}
            <button
              type="button"
              onClick={onSignIn}
              aria-haspopup="dialog"
              className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone"
            >
              Members sign at once
            </button>
          </p>
          <label htmlFor={`${id}-name`} className="sr-only">
            Your name
          </label>
          <input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={GUEST_NAME_MAX}
            autoComplete="name"
            autoFocus
            placeholder="Your name"
            className="w-full rounded-sm border border-bone/15 bg-ink/40 px-3 py-2.5 text-[0.9375rem] font-light text-bone placeholder:text-bone/30 focus:border-gilt focus:outline-none"
          />
          {/* people don't see or reach this; robots fill it in */}
          <div aria-hidden className="absolute -left-[200vw] top-0 h-px w-px overflow-hidden">
            <input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <label htmlFor={`${id}-text`} className="sr-only">
            Your words
          </label>
        </>
      ) : (
        <label htmlFor={`${id}-text`} className="text-[0.6875rem] font-light text-bone/50">
          Signing as <span className="text-bone/80">{viewerName}</span>
        </label>
      )}
      <textarea
        id={`${id}-text`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={GUESTBOOK_MAX}
        rows={4}
        autoFocus={viewerName !== null}
        aria-describedby={`${id}-count`}
        aria-invalid={error ? true : undefined}
        placeholder={`A few words for ${artistFirstName}…`}
        className="w-full resize-none rounded-sm border border-bone/15 bg-ink/40 px-3 py-2.5 text-[0.9375rem] font-light leading-relaxed text-bone placeholder:text-bone/30 focus:border-gilt focus:outline-none aria-[invalid=true]:border-ember/70"
      />
      <FormNotice>{error}</FormNotice>
      <div className="flex items-center justify-between gap-4">
        <span id={`${id}-count`} className="text-[0.6875rem] font-light text-bone/35 lining-nums">
          {text.length}/{GUESTBOOK_MAX} · plain text, no links
        </span>
        <div className="flex items-center gap-4">
          <button type="button" onClick={onCancel} className={`${smallButton} text-bone/55 hover:text-bone`}>
            Cancel
          </button>
          <button type="submit" disabled={sending} className="btn-primary btn-compact disabled:opacity-60">
            {sending ? "Signing…" : "Sign"}
          </button>
        </div>
      </div>
    </form>
  );
}
