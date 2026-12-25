import type { InputHTMLAttributes, ReactNode } from "react";

/** A link inside a sentence under a form. */
export const textLink =
  "text-bone underline decoration-bone/30 underline-offset-4 transition-colors hover:text-gilt-bright hover:decoration-gilt";

/** A labelled field. */
export function Field({
  label,
  name,
  error,
  hint,
  ...input
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = `field-${name}`;
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-ui font-medium text-bone">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={note}
        className="field"
        {...input}
      />
      {error ? (
        <p id={note} className="text-note text-ember">
          {error}
        </p>
      ) : hint ? (
        <p id={note} className="text-note text-stone">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A message about the whole form (wrong password, email sent…), announced to screen readers. */
export function FormNotice({ tone = "error", children }: { tone?: "error" | "info"; children?: ReactNode }) {
  return (
    // empty, it stays in the page for screen readers but takes no room in the form
    <div aria-live="polite" role={tone === "error" ? "alert" : "status"} className="empty:absolute">
      {children ? (
        <p
          className={`rounded-md border px-4 py-3 text-ui ${
            tone === "error" ? "border-ember/35 bg-ember/5 text-ember" : "border-gilt/35 bg-gilt/5 text-bone/80"
          }`}
        >
          {children}
        </p>
      ) : null}
    </div>
  );
}

/** "or" between the email form and Google. */
export function OrRule() {
  return (
    <div className="flex items-center gap-4 text-ui text-stone" aria-hidden>
      <span className="h-px flex-1 bg-bone/10" />
      or
      <span className="h-px flex-1 bg-bone/10" />
    </div>
  );
}
