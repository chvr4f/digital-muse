"use client";

import { useState } from "react";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { FormNotice } from "@/components/auth/fields";
import { reportContent } from "@/app/m/[slug]/actions";
import { REPORT_REASONS, type ReportReason, type ReportTarget } from "@/lib/reports";

/** What's being reported: `label` names it in the dialog ("the entry by Inès", "Forest City"). */
export type ReportSubject = { type: ReportTarget; id: string; label: string };

const NOUN: Record<ReportTarget, string> = { guestbook: "entry", artwork: "piece", museum: "museum" };

/**
 * Tells the moderators something is wrong: a reason, a few optional words.
 * Used for guestbook entries, pieces and museums.
 */
export default function ReportDialog({
  subject,
  onClose,
  onReported,
}: {
  subject: ReportSubject | null;
  onClose: () => void;
  onReported: (subject: ReportSubject) => void;
}) {
  return (
    <Dialog open={subject !== null} onClose={onClose} title={subject ? `Report this ${NOUN[subject.type]}` : "Report"}>
      {subject ? <ReportForm key={subject.id} subject={subject} onClose={onClose} onReported={onReported} /> : null}
    </Dialog>
  );
}

function ReportForm({
  subject,
  onClose,
  onReported,
}: {
  subject: ReportSubject;
  onClose: () => void;
  onReported: (subject: ReportSubject) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const reasons = REPORT_REASONS.filter((r) => r.for.includes(subject.type));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return setError("Choose what's wrong.");
    setSending(true);
    setError(null);
    const result = await reportContent({ target: subject.type, targetId: subject.id, reason, details }).catch(() => null);
    setSending(false);
    if (!result) return setError("Couldn't reach the museum. Check your connection and try again.");
    if (!result.ok) return setError(result.error);
    setSent(true);
    onReported(subject);
  };

  return (
    <div className="flex flex-col gap-6 p-7 md:p-9">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="museum-label">Report</p>
          <h2 className="mt-3 font-display text-2xl font-light leading-snug text-bone">
            {sent ? "Thank you." : `What's wrong with ${subject.label}?`}
          </h2>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {sent ? (
        <>
          <p className="text-sm font-light leading-relaxed text-bone/70">
            We&apos;ll take a look. The artist and the person you reported aren&apos;t told who sent it.
          </p>
          <button type="button" onClick={onClose} className="btn-ghost btn-compact self-start">
            Close
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          <fieldset className="flex flex-col gap-1">
            <legend className="sr-only">Reason</legend>
            {reasons.map((r) => (
              <label
                key={r.value}
                className="flex cursor-pointer items-center gap-3 rounded-sm px-2 py-2 text-[0.9375rem] font-light text-bone/85 transition-colors hover:bg-bone/5"
              >
                <input
                  type="radio"
                  name="reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="h-3.5 w-3.5 accent-gilt"
                />
                {r.label}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-2">
            <span className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">More details (optional)</span>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={500}
              rows={3}
              className="w-full resize-none rounded-sm border border-bone/15 bg-transparent px-3 py-2.5 text-[0.9375rem] font-light leading-relaxed text-bone placeholder:text-bone/25 focus:border-gilt focus:outline-none"
            />
          </label>
          <FormNotice>{error}</FormNotice>
          <div className="flex items-center gap-5">
            <button type="submit" disabled={sending} className="btn-primary btn-compact disabled:opacity-60">
              {sending ? "Sending…" : "Send report"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-[0.625rem] uppercase tracking-[0.3em] text-bone/55 transition-colors hover:text-bone"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
