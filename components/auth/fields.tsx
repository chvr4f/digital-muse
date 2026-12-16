import type { InputHTMLAttributes, ReactNode } from "react";

/** A labelled, underlined input in the landing page's voice. */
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
      <label htmlFor={id} className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">
        {label}
      </label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={note}
        className="w-full rounded-none border-0 border-b border-bone/20 bg-transparent px-0 py-2.5 text-[0.9375rem] font-light text-bone transition-colors duration-300 placeholder:text-bone/25 hover:border-bone/35 focus:border-gilt focus:outline-none aria-[invalid=true]:border-ember/80"
        {...input}
      />
      {error ? (
        <p id={note} className="text-xs font-light text-ember">
          {error}
        </p>
      ) : hint ? (
        <p id={note} className="text-xs font-light text-bone/40">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A message about the whole form (wrong password, email sent…), announced to screen readers. */
export function FormNotice({ tone = "error", children }: { tone?: "error" | "info"; children?: ReactNode }) {
  return (
    <div aria-live="polite" role={tone === "error" ? "alert" : "status"}>
      {children ? (
        <p
          className={`rounded-sm border px-4 py-3 text-[0.8125rem] font-light leading-relaxed ${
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
    <div className="flex items-center gap-4 text-[0.625rem] uppercase tracking-[0.35em] text-bone/35" aria-hidden>
      <span className="h-px flex-1 bg-bone/10" />
      or
      <span className="h-px flex-1 bg-bone/10" />
    </div>
  );
}
