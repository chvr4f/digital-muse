"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { sendLetter } from "@/app/(pages)/contact/actions";
import { FormNotice } from "@/components/auth/fields";
import { fieldLabel, inputClass, selectClass } from "@/components/studio/ui";
import { CONTACT_MAX, CONTACT_TOPICS, type ContactTopic } from "@/lib/contact";

/** A letter to Muse. It waits in the back room for a person; the answer comes by email. */
export default function ContactForm({ name, email, topic }: { name: string; email: string; topic: ContactTopic }) {
  const id = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const value = (field: string) => String(form.get(field) ?? "");
    setSending(true);
    setErrors({});
    setError(null);
    const result = await sendLetter(Object.fromEntries(["topic", "name", "email", "message", "website"].map((f) => [f, value(f)]))).catch(
      () => null,
    );
    setSending(false);
    if (result?.ok) return setSentTo(value("email"));
    if (result && "fields" in result && result.fields) {
      setErrors(result.fields);
      const first = formElement.elements.namedItem(Object.keys(result.fields)[0]);
      if (first instanceof HTMLElement) first.focus();
    }
    setError(result?.error ?? "Couldn't reach Muse. Your letter is still here; try again.");
  };

  if (sentTo) {
    return (
      <div role="status" className="flex flex-col items-center gap-6 text-center">
        <p className="font-display text-2xl font-light text-bone">Your letter is on the desk.</p>
        <p className="max-w-md text-sm font-light leading-relaxed text-bone/70">
          A person reads it and answers at <span className="break-all text-bone">{sentTo}</span>.
        </p>
        <Link href="/" className="btn-ghost">
          Back to the museum
        </Link>
      </div>
    );
  }

  const described = (field: string) => ({
    id: `${id}-${field}`,
    name: field,
    // the complaint goes as soon as they start putting it right
    onChange: () => setErrors((all) => (all[field] ? { ...all, [field]: "" } : all)),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
  });
  const problem = (field: string) =>
    errors[field] ? (
      <p id={`${id}-${field}-error`} className="text-xs font-light text-ember">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-7 text-left" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-topic`} className={fieldLabel}>
          What it&apos;s about
        </label>
        <select defaultValue={topic} className={selectClass} {...described("topic")}>
          {CONTACT_TOPICS.map((t) => (
            <option key={t.id} value={t.id} className="bg-ink">
              {t.label}
            </option>
          ))}
        </select>
        {problem("topic")}
      </div>
      <div className="grid gap-7 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-name`} className={fieldLabel}>
            Your name
          </label>
          <input defaultValue={name} maxLength={80} autoComplete="name" className={inputClass} {...described("name")} />
          {problem("name")}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-email`} className={fieldLabel}>
            Your email
          </label>
          <input type="email" defaultValue={email} maxLength={254} autoComplete="email" className={inputClass} {...described("email")} />
          {problem("email")}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-message`} className={fieldLabel}>
          Your letter
        </label>
        <textarea rows={7} maxLength={CONTACT_MAX} className={`${inputClass} resize-y leading-relaxed`} {...described("message")} />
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
      <button type="submit" disabled={sending} className="btn-primary self-center disabled:opacity-60">
        {sending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
