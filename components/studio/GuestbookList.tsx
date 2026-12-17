"use client";

import { useState } from "react";
import Link from "next/link";
import { moreStudioEntries, setEntryHidden } from "@/app/studio/actions";
import type { StudioEntry } from "@/app/studio/types";
import { FormNotice } from "@/components/auth/fields";
import { EntryText, Initial } from "@/components/museum/GuestbookPanel";
import { Badge, EmptyState, Switch, textButton } from "./ui";

type Initial = { entries: StudioEntry[]; more: boolean; total: number; hidden: number };

/** Every entry in the artist's guestbook, each with a switch that keeps it on the wall or takes it down. */
export default function GuestbookList({
  initial,
  published,
  museumUrl,
}: {
  initial: Initial;
  published: boolean;
  museumUrl: string;
}) {
  const [entries, setEntries] = useState(initial.entries);
  const [more, setMore] = useState(initial.more);
  const [hiddenCount, setHiddenCount] = useState(initial.hidden);
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const setHidden = (id: string, hidden: boolean) => {
    setEntries((all) => all.map((e) => (e.id === id ? { ...e, hidden } : e)));
    setHiddenCount((n) => n + (hidden ? 1 : -1));
  };

  const toggle = async (entry: StudioEntry) => {
    const hidden = !entry.hidden;
    setNotice(null);
    setHidden(entry.id, hidden);
    setBusy((prev) => new Set(prev).add(entry.id));
    const result = await setEntryHidden({ entryId: entry.id, hidden }).catch(() => null);
    setBusy((prev) => {
      const next = new Set(prev);
      next.delete(entry.id);
      return next;
    });
    if (result?.ok) return;
    setHidden(entry.id, !hidden);
    setNotice(result?.error ?? "Couldn't reach the studio. Check your connection and try again.");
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

  if (entries.length === 0) {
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
        The guestbook waits on the last wall of your museum. Visitors with a free account can leave a few words, and
        you&apos;ll find them here.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[0.6875rem] uppercase tracking-[0.3em] text-bone/45 lining-nums">
        {initial.total} {initial.total === 1 ? "entry" : "entries"}
        {hiddenCount ? ` · ${hiddenCount} hidden` : ""}
      </p>
      <FormNotice>{notice}</FormNotice>
      <ol className="flex flex-col divide-y divide-bone/10 border-y border-bone/10">
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-start sm:gap-6">
            <div className={`flex min-w-0 flex-1 gap-4 transition-opacity ${entry.hidden ? "opacity-45" : ""}`}>
              <Initial name={entry.author.name} src={entry.author.avatarUrl} size="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <EntryText entry={entry} />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 pl-13 sm:w-52 sm:justify-end sm:pl-0">
              {entry.hidden ? <Badge tone="muted">Hidden</Badge> : null}
              <Switch
                checked={!entry.hidden}
                onClick={() => toggle(entry)}
                disabled={busy.has(entry.id)}
                label="On the wall"
                aria-label={`Show the entry by ${entry.author.name} on the wall`}
              />
            </div>
          </li>
        ))}
      </ol>
      {more ? (
        <button type="button" onClick={loadMore} disabled={loadingMore} className={`${textButton} self-start`}>
          {loadingMore ? "Loading…" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}
