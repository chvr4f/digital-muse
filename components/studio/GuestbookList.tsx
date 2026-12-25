"use client";

import { useState } from "react";
import Link from "next/link";
import { moreStudioEntries, removeGuestEntry, setEntryHidden } from "@/app/studio/actions";
import type { StudioEntry } from "@/app/studio/types";
import { FormNotice } from "@/components/auth/fields";
import { EntryText, Initial } from "@/components/museum/GuestbookPanel";
import Confirm from "./Confirm";
import { Badge, EmptyState, SectionTitle, Switch, textButton } from "./ui";

type Initial = { waiting: StudioEntry[]; entries: StudioEntry[]; more: boolean; total: number; hidden: number };

const OFFLINE = "Couldn't reach the studio. Check your connection and try again.";

/**
 * The artist's guestbook: guests' entries waiting to be let in, then every entry on the wall, each with
 * a switch that takes it down. A guest's entry can also be removed for good: nobody else can.
 */
export default function GuestbookList({
  initial,
  published,
  guestsSign,
  museumUrl,
}: {
  initial: Initial;
  published: boolean;
  /** Visitors without an account may sign. */
  guestsSign: boolean;
  museumUrl: string;
}) {
  const [waiting, setWaiting] = useState(initial.waiting);
  const [entries, setEntries] = useState(initial.entries);
  const [total, setTotal] = useState(initial.total);
  const [removing, setRemoving] = useState<StudioEntry | null>(null);
  const [more, setMore] = useState(initial.more);
  const [hiddenCount, setHiddenCount] = useState(initial.hidden);
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const setHidden = (id: string, hidden: boolean) => {
    setEntries((all) => all.map((e) => (e.id === id ? { ...e, hidden } : e)));
    setHiddenCount((n) => n + (hidden ? 1 : -1));
  };

  /** Runs a change with the entry's buttons held still. */
  const during = async <T,>(id: string, work: Promise<T>) => {
    setNotice(null);
    setBusy((prev) => new Set(prev).add(id));
    const result = await work.catch(() => null);
    setBusy((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    return result;
  };

  const toggle = async (entry: StudioEntry) => {
    const hidden = !entry.hidden;
    setHidden(entry.id, hidden);
    const result = await during(entry.id, setEntryHidden({ entryId: entry.id, hidden }));
    if (result?.ok) return;
    setHidden(entry.id, !hidden);
    setNotice(result?.error ?? OFFLINE);
  };

  const letIn = async (entry: StudioEntry) => {
    const result = await during(entry.id, setEntryHidden({ entryId: entry.id, hidden: false }));
    if (!result?.ok) return setNotice(result?.error ?? OFFLINE);
    setWaiting((all) => all.filter((e) => e.id !== entry.id));
    setEntries((all) => [{ ...entry, waiting: false, hidden: false }, ...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setTotal((n) => n + 1);
  };

  const remove = async (entry: StudioEntry) => {
    const result = await during(entry.id, removeGuestEntry(entry.id));
    setRemoving(null);
    if (!result?.ok) return setNotice(result?.error ?? OFFLINE);
    if (waiting.some((e) => e.id === entry.id)) return setWaiting((all) => all.filter((e) => e.id !== entry.id));
    setEntries((all) => all.filter((e) => e.id !== entry.id));
    setTotal((n) => n - 1);
    if (entry.hidden) setHiddenCount((n) => n - 1);
  };

  const loadMore = async () => {
    const last = entries[entries.length - 1];
    if (!last) return;
    setLoadingMore(true);
    const result = await moreStudioEntries({ before: last.createdAt }).catch(() => null);
    setLoadingMore(false);
    if (!result?.ok) return setNotice(result?.error ?? "Couldn't load more entries. Try again.");
    setEntries((prev) => [...prev, ...result.entries.filter((e) => !prev.some((p) => p.id === e.id))]);
    setMore(result.more);
  };

  if (entries.length === 0 && waiting.length === 0) {
    return (
      <EmptyState
        title="No one has signed yet."
        action={
          published ? (
            <Link href={`${museumUrl}?intent=guestbook`} className="btn-ghost btn-compact">
              Visit the last wall
            </Link>
          ) : (
            <Link href="/studio/settings" className="btn-ghost btn-compact">
              Open your museum
            </Link>
          )
        }
      >
        The guestbook waits on the last wall of your museum.{" "}
        {guestsSign
          ? "Anyone can leave a few words. Guests without an account wait here for you to let them in."
          : "Visitors with a free account can leave a few words, and you'll find them here."}
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <FormNotice>{notice}</FormNotice>

      {waiting.length ? (
        <section aria-label="Waiting to be let in" className="mb-4 rounded-sm border border-gilt/30 bg-gilt/[0.05] p-5 md:p-7">
          <SectionTitle>
            {waiting.length} {waiting.length === 1 ? "guest waits" : "guests wait"} to be let in
          </SectionTitle>
          <p className="-mt-3 mb-4 text-sm font-light text-bone/55">
            They signed without an account. Only you see these until you let them in.
          </p>
          <ol className="flex flex-col divide-y divide-bone/10">
            {waiting.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-start sm:gap-6">
                <div className="flex min-w-0 flex-1 gap-4">
                  <Initial name={entry.author.name} src={null} size="h-9 w-9" />
                  <div className="min-w-0 flex-1">
                    <EntryText entry={entry} />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-6 pl-13 sm:justify-end sm:pl-0">
                  <button
                    type="button"
                    onClick={() => remove(entry)}
                    disabled={busy.has(entry.id)}
                    aria-label={`Remove the entry by ${entry.author.name}`}
                    className={`${textButton} text-bone/55`}
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => letIn(entry)}
                    disabled={busy.has(entry.id)}
                    aria-label={`Let in the entry by ${entry.author.name}`}
                    className="btn-primary btn-compact disabled:opacity-60"
                  >
                    Let it in
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <p className="text-[0.75rem] uppercase tracking-[0.3em] text-bone/45 lining-nums">
        {total} {total === 1 ? "entry" : "entries"} on the wall
        {hiddenCount ? ` · ${hiddenCount} hidden` : ""}
      </p>
      <ol className="flex flex-col divide-y divide-bone/10 border-y border-bone/10">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-start sm:gap-6">
            <div className={`flex min-w-0 flex-1 gap-4 transition-opacity ${entry.hidden ? "opacity-45" : ""}`}>
              <Initial name={entry.author.name} src={entry.author.avatarUrl} size="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <EntryText entry={entry} />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 pl-13 sm:min-w-52 sm:justify-end sm:pl-0">
              {entry.hidden ? <Badge tone="muted">Hidden</Badge> : null}
              <Switch
                checked={!entry.hidden}
                onClick={() => toggle(entry)}
                disabled={busy.has(entry.id)}
                label="On the wall"
                aria-label={`Show the entry by ${entry.author.name} on the wall`}
              />
              {entry.author.id === null ? (
                <button
                  type="button"
                  onClick={() => setRemoving(entry)}
                  disabled={busy.has(entry.id)}
                  aria-label={`Remove the entry by ${entry.author.name} for good`}
                  className={`${textButton} text-bone/45`}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {more ? (
        <button type="button" onClick={loadMore} disabled={loadingMore} className={`${textButton} self-start`}>
          {loadingMore ? "Loading…" : "Show more"}
        </button>
      ) : null}

      <Confirm
        open={removing !== null}
        title="Remove this entry?"
        confirmLabel="Remove"
        busy={removing !== null && busy.has(removing.id)}
        onConfirm={() => removing && remove(removing)}
        onCancel={() => setRemoving(null)}
      >
        {removing?.author.name} signed as a guest. Their words leave the guestbook for good. To take them off the wall and keep
        them, use the switch instead.
      </Confirm>
    </div>
  );
}
