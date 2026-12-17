"use client";

import { useState } from "react";
import { moderateReport } from "@/app/admin/actions";
import { FormNotice } from "@/components/auth/fields";
import { Badge, EmptyState, Thumb } from "@/components/studio/ui";
import { intentParam } from "@/lib/intent";
import { fullDate, relativeDate } from "@/lib/relativeDate";
import type { QueueItem, QueueView } from "@/lib/reports";

type Action = "hide" | "dismiss" | "restore";

const KIND: Record<QueueItem["type"], string> = { artwork: "Piece", museum: "Museum", guestbook: "Guestbook entry" };

const smallButton =
  "text-[0.625rem] uppercase tracking-[0.3em] transition-colors disabled:cursor-wait disabled:opacity-40";
const link = "text-gilt underline decoration-gilt/40 underline-offset-4 transition-colors hover:text-bone";

/** What the row calls the thing, in buttons and notices: “Forest City”, Ortega Studio, the entry by Inès. */
function nameOf(item: QueueItem) {
  if (item.type === "artwork") return `“${item.title}”`;
  if (item.type === "guestbook") return item.author ? `the entry by ${item.author}` : "the entry";
  return item.title;
}

/**
 * Where to see it for yourself (a new tab): the piece opened, the museum, or its
 * guestbook. Nothing hidden or deleted: no one can open those.
 */
function hrefOf(item: QueueItem) {
  if (!item.museum || !item.exists || item.hidden) return null;
  const base = `/m/${item.museum.slug}`;
  if (item.type === "artwork") return `${base}?intent=${intentParam({ kind: "piece", artworkId: item.id })}`;
  if (item.type === "guestbook") return `${base}?intent=${intentParam({ kind: "guestbook" })}`;
  return base;
}

/**
 * The moderation queue. Each row is one reported thing with every report about
 * it; a decision keeps the row in place (dimmed, saying what happened), so the
 * next one is where the eye already is. Hiding can be undone from the row.
 */
export default function ReportQueue({ view, initial }: { view: QueueView; initial: QueueItem[] }) {
  const [items, setItems] = useState(() => initial.map((item) => ({ ...item, decided: null as Action | null })));
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const decide = async (item: QueueItem, action: Action) => {
    setBusy(`${item.type}:${item.id}`);
    setNotice(null);
    const result = await moderateReport({ target: item.type, targetId: item.id, action }).catch(() => null);
    setBusy(null);
    if (!result) return setNotice("Couldn't reach Muse. Check your connection and try again.");
    if (!result.ok) {
      // deleted since the page loaded: the row says so and keeps only Dismiss
      if (result.code === "not_found") {
        setItems((all) => all.map((it) => (it.type === item.type && it.id === item.id ? { ...it, exists: false } : it)));
      }
      return setNotice(result.error);
    }
    setItems((all) =>
      all.map((it) =>
        it.type === item.type && it.id === item.id
          ? { ...it, decided: action, hidden: action === "hide" ? true : action === "restore" ? false : it.hidden }
          : it,
      ),
    );
  };

  if (!items.length) {
    return view === "open" ? (
      <EmptyState title="No open reports.">The halls are quiet. Anything visitors flag will wait here.</EmptyState>
    ) : (
      <EmptyState title="Nothing resolved yet.">Reports you hide or dismiss are kept here, newest first.</EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <FormNotice>{notice}</FormNotice>
      <ul className="flex flex-col gap-4">
        {items.map((item) => {
          const key = `${item.type}:${item.id}`;
          const working = busy === key;
          const href = hrefOf(item);
          const name = nameOf(item);
          // in the open queue a decision closes the row; in the resolved one, showing again does
          const closed = view === "open" ? item.decided !== null && item.decided !== "restore" : false;
          const outcome =
            item.decided === "hide"
              ? "Hidden from visitors."
              : item.decided === "dismiss"
                ? "Dismissed: it stays on show."
                : item.decided === "restore"
                  ? "On show again."
                  : null;
          // only what the moderators hid can be shown again (an artist may hide a guestbook entry themselves)
          const canRestore =
            item.exists &&
            item.hidden &&
            (item.decided === "hide" || (view === "resolved" && item.resolution === "hidden" && !item.decided));
          const shownAgain =
            view === "resolved" && item.resolution === "hidden" && item.exists && !item.hidden && !item.decided;
          const undecided = view === "open" && !item.decided;
          return (
            <li
              key={key}
              className={`flex gap-5 rounded-sm border p-5 backdrop-blur-md transition-opacity duration-500 md:p-6 ${
                closed ? "border-bone/10 bg-[#141210]/40 opacity-60" : "border-bone/10 bg-[#141210]/60"
              }`}
            >
              {item.imageUrl ? (
                <span className="h-20 w-20 shrink-0 overflow-hidden rounded-sm border border-bone/10 bg-charcoal">
                  <Thumb src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                </span>
              ) : null}

              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.5625rem] uppercase tracking-[0.3em] text-bone/45">
                  <span className="text-gilt">{KIND[item.type]}</span>
                  <span className="lining-nums">
                    {item.reports} {item.reports === 1 ? "report" : "reports"}
                  </span>
                  <span title={fullDate(view === "open" ? item.lastAt : (item.resolvedAt ?? item.lastAt))}>
                    {view === "open"
                      ? `Last ${relativeDate(item.lastAt)}`
                      : `${item.resolution === "hidden" ? "Hidden" : "Dismissed"} ${relativeDate(item.resolvedAt ?? item.lastAt)}`}
                  </span>
                  {!item.exists ? (
                    <Badge tone="muted">Deleted</Badge>
                  ) : item.hidden ? (
                    <Badge tone="ember">Hidden</Badge>
                  ) : shownAgain ? (
                    <Badge tone="muted">On show again</Badge>
                  ) : null}
                </p>

                <div className="min-w-0">
                  <h2 className="truncate font-display text-2xl font-light text-bone">
                    {item.type === "guestbook"
                      ? item.author
                        ? `Entry by ${item.author}`
                        : "Guestbook entry"
                      : item.title}
                  </h2>
                  <p className="mt-1 text-xs font-light text-bone/50">
                    {item.museum ? (
                      <>
                        {item.type === "museum" ? "By " : `In ${item.museum.name}`}
                        {item.owner ? `${item.type === "museum" ? "" : ", by "}${item.owner}` : null}
                        {href ? (
                          <>
                            {" · "}
                            <a href={href} target="_blank" rel="noreferrer" className={link}>
                              View<span className="sr-only"> {name} in a new tab</span>
                            </a>
                          </>
                        ) : null}
                      </>
                    ) : (
                      "Its museum is gone."
                    )}
                  </p>
                </div>

                {item.excerpt ? (
                  <blockquote className="whitespace-pre-line border-l border-gilt/30 pl-4 text-sm font-light leading-relaxed text-bone/70">
                    {item.excerpt}
                  </blockquote>
                ) : null}

                <ul aria-label="Reasons given" className="flex flex-col gap-1 text-[0.8125rem] font-light text-bone/65">
                  {item.reasons.map((reason, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden className="text-gilt/60">
                        ◆
                      </span>
                      <span className="min-w-0 break-words">{reason}</span>
                    </li>
                  ))}
                  {item.reports > item.reasons.length ? (
                    <li className="pl-5 text-xs text-bone/40 lining-nums">
                      and {item.reports - item.reasons.length} more
                    </li>
                  ) : null}
                </ul>

                {outcome || undecided || canRestore ? (
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-bone/10 pt-4">
                    {outcome ? (
                      <p role="status" className="text-[0.8125rem] font-light text-bone/70">
                        {outcome}
                      </p>
                    ) : null}

                    {undecided ? (
                      <>
                        {item.exists ? (
                          <button
                            type="button"
                            onClick={() => void decide(item, "hide")}
                            disabled={busy !== null}
                            aria-label={`Hide ${name}`}
                            className="btn-primary btn-compact disabled:opacity-60"
                          >
                            {working ? "Hiding…" : "Hide content"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void decide(item, "dismiss")}
                          disabled={busy !== null}
                          aria-label={`Dismiss the reports on ${name}`}
                          className={`${smallButton} text-bone/60 hover:text-bone`}
                        >
                          Dismiss
                        </button>
                      </>
                    ) : null}

                    {canRestore ? (
                      <button
                        type="button"
                        onClick={() => void decide(item, "restore")}
                        disabled={busy !== null}
                        aria-label={`Show ${name} again`}
                        className={`${smallButton} text-gilt hover:text-bone`}
                      >
                        {working ? "Showing…" : "Show again"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
