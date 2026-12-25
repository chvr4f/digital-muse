"use client";

import { useId, useState, type FormEvent } from "react";
import { sendEnquiry } from "@/app/m/[slug]/actions";
import { ENQUIRY_MAX } from "@/lib/limits";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { FormNotice } from "@/components/auth/fields";

/** What the visitor writes about: a piece, or the museum in general (`piece: null`). */
export type EnquirySubject = { piece: { id: string; title: string; price: string | null } | null };

const label = "text-[0.625rem] uppercase tracking-[0.35em] text-bone/55";
const input =
  "w-full rounded-none border-0 border-b border-bone/20 bg-transparent px-0 py-2.5 text-[0.9375rem] font-light text-bone transition-colors placeholder:text-bone/25 hover:border-bone/35 focus:border-gilt focus:outline-none aria-[invalid=true]:border-ember/80";

/** Writes to the artist without leaving the museum. The message waits for them in their Studio. */
export default function EnquiryDialog({
  subject,
  museumId,
  artist,
  viewerName,
  email,
  onClose,
}: {
  subject: EnquirySubject | null;
  museumId: string;
  artist: string;
  viewerName: string | null;
  /** The artist's own address, when they show one: some would rather use their mail. */
  email: string | null;
  onClose: () => void;
}) {
  const title = subject?.piece ? `Enquire about “${subject.piece.title}”` : `Write to ${artist}`;
  return (
    <Dialog open={subject !== null} onClose={onClose} title={title}>
      {subject ? (
        <EnquiryForm
          key={subject.piece?.id ?? "museum"}
          subject={subject}
          museumId={museumId}
          artist={artist}
          viewerName={viewerName}
          email={email}
          heading={title}
          onClose={onClose}
        />
      ) : null}
    </Dialog>
  );
}

function EnquiryForm({
  subject,
  museumId,
  artist,
  viewerName,
  email,
  heading,
  onClose,
}: {
  subject: EnquirySubject;
  museumId: string;
  artist: string;
  viewerName: string | null;
  email: string | null;
  heading: string;
  onClose: () => void;
}) {
  const id = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    setSending(true);
    setErrors({});
    setError(null);
    const result = await sendEnquiry({
      museumId,
      artworkId: subject.piece?.id ?? null,
      name: value("name"),
      email: value("email"),
      message: value("message"),
      website: value("website"),
    }).catch(() => null);
    setSending(false);
    if (result?.ok) return setSentTo(value("email"));
    if (result && "fields" in result && result.fields) setErrors(result.fields);
    setError(result?.error ?? "Couldn't reach the museum. Your message is still here; try again.");
  };

  const described = (name: string) => ({
    // the complaint goes as soon as they start putting it right
    onChange: () => setErrors((all) => (all[name] ? { ...all, [name]: "" } : all)),
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-error` : undefined,
  });
  const problem = (name: string) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} className="text-xs font-light text-ember">
        {errors[name]}
      </p>
    ) : null;

  return (
    <div className="flex flex-col gap-6 p-7 md:p-9">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="museum-label">{sentTo ? "Sent" : "Enquiry"}</p>
          <h2 className="mt-3 break-words font-display text-2xl font-light leading-snug text-bone">
            {sentTo ? `${artist} has your message.` : heading}
          </h2>
          {!sentTo && subject.piece?.price ? (
            <p className="mt-2 font-display text-lg font-light text-bone/70 lining-nums">{subject.piece.price}</p>
          ) : null}
        </div>
        <CloseButton onClick={onClose} />
      </div>
      {sentTo ? (
        <>
          <p role="status" className="text-sm font-light leading-relaxed text-bone/70">
            They&apos;ll answer at {sentTo}. Muse passes messages on and takes no part in a sale.
          </p>
          <button type="button" onClick={onClose} className="btn-ghost btn-compact self-start">
            Back to the museum
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-name`} className={label}>
                Your name
              </label>
              <input
                id={`${id}-name`}
                name="name"
                defaultValue={viewerName ?? ""}
                maxLength={80}
                autoComplete="name"
                className={input}
                {...described("name")}
              />
              {problem("name")}
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-email`} className={label}>
                Your email
              </label>
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                className={input}
                {...described("email")}
              />
              {problem("email")}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-message`} className={label}>
              Message
            </label>
            <textarea
              id={`${id}-message`}
              name="message"
              rows={5}
              maxLength={ENQUIRY_MAX}
              placeholder={subject.piece ? "Is it still available? Could you tell me about shipping?" : "A question, a commission, a thank you."}
              className={`${input} resize-y leading-relaxed`}
              {...described("message")}
            />
            {problem("message")}
          </div>
          {/* people don't see or reach this; robots fill it in */}
          <div aria-hidden className="absolute -left-[200vw] top-0 h-px w-px overflow-hidden">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <FormNotice>{error}</FormNotice>
          <div className="flex flex-wrap items-center justify-between gap-5">
            <button type="submit" disabled={sending} className="btn-primary btn-compact disabled:opacity-60">
              {sending ? "Sending…" : "Send"}
            </button>
            {email ? (
              <a
                href={`mailto:${email}${subject.piece ? `?subject=${encodeURIComponent(`About “${subject.piece.title}”`)}` : ""}`}
                className="text-xs font-light text-bone/55 underline decoration-bone/25 underline-offset-4 transition-colors hover:text-gilt"
              >
                Or write from your own mail
              </a>
            ) : null}
          </div>
          <p className="text-xs font-light leading-relaxed text-bone/40">
            {artist} sees your name, email and message. Nobody else does.
          </p>
        </form>
      )}
    </div>
  );
}
