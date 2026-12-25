import type { ButtonHTMLAttributes, ReactNode } from "react";

export { Thumb, ProgressLine } from "@/components/onboarding/ui";

/** The label, headline and lede that open each studio page, with its main actions on the right. */
export function PageHeader({
  label,
  title,
  lede,
  actions,
}: {
  label: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <p className="museum-label mb-4">{label}</p>
        <h1 className="headline text-bone" style={{ fontSize: "clamp(2rem, 3.6vw, 3.1rem)" }}>
          {title}
        </h1>
        {lede ? <p className="mt-4 max-w-xl text-sm font-light leading-relaxed text-bone/55">{lede}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** A small uppercase tag: a plan name, a status. */
export function Badge({
  children,
  tone = "gilt",
  className = "",
}: {
  children: ReactNode;
  tone?: "gilt" | "muted" | "open" | "ember";
  className?: string;
}) {
  const tones = {
    gilt: "border-gilt/45 text-gilt",
    muted: "border-bone/20 text-bone/55",
    open: "border-gilt/60 bg-gilt/10 text-[#d9ba8c]",
    ember: "border-ember/45 text-ember",
  } as const;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[0.75rem] uppercase leading-none tracking-[0.16em] ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** A framed panel in the landing page's card style. */
export function Panel({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`scroll-mt-24 rounded-sm border border-bone/10 bg-[#141210]/60 p-6 backdrop-blur-md md:p-8 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="font-display text-2xl font-light text-bone">{children}</h2>
      {aside}
    </div>
  );
}

/** What a page says when there's nothing to show yet. */
export function EmptyState({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 rounded-sm border border-dashed border-bone/15 px-6 py-16 text-center">
      <div className="gilt-rule w-16" />
      <p className="font-display text-2xl font-light text-bone md:text-3xl">{title}</p>
      {children ? <p className="max-w-md text-sm font-light leading-relaxed text-bone/50">{children}</p> : null}
      {action}
    </div>
  );
}

/** An on/off switch with its label. */
export function Switch({
  checked,
  label,
  hint,
  ...button
}: { checked: boolean; label: ReactNode; hint?: ReactNode } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "role">) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="group flex items-center gap-4 text-left disabled:opacity-60"
      {...button}
    >
      <span
        aria-hidden
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300 ${
          checked ? "border-gilt bg-gilt/25" : "border-bone/25 bg-bone/5"
        }`}
      >
        <span
          className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full transition-all duration-300 ${
            checked ? "left-6 bg-gilt" : "left-1 bg-bone/60"
          }`}
        />
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[0.75rem] uppercase tracking-[0.3em] text-bone">{label}</span>
        {hint ? <span className="text-xs font-light text-bone/50">{hint}</span> : null}
      </span>
    </button>
  );
}

/** Small uppercase text buttons (Edit, Remove, Clear…). On phones and tablets they reach 44 px tall to tap, without taking more room.
    The gilt gives way to any colour named beside it (:where weighs nothing), so a removing button can be ember. */
export const textButton =
  "max-lg:-my-3.5 max-lg:py-3.5 text-[0.75rem] uppercase tracking-[0.3em] [:where(&)]:text-gilt transition-colors hover:text-bone disabled:cursor-not-allowed disabled:opacity-40";

/** The underlined input style shared with the login form. */
export const inputClass =
  "w-full rounded-none border-0 border-b border-bone/20 bg-transparent px-0 py-2.5 text-[0.9375rem] font-light text-bone transition-colors duration-300 placeholder:text-bone/25 hover:border-bone/35 focus:border-gilt focus:outline-none aria-[invalid=true]:border-ember/80";

/** The same line under a list to choose from, with an arrow at its end. */
export const selectClass = `${inputClass} cursor-pointer appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2010%206'%3E%3Cpath%20d='M1%201l4%204%204-4'%20fill='none'%20stroke='%23bd9160'/%3E%3C/svg%3E")] bg-[length:0.625rem] bg-[position:right_0.25rem_center] bg-no-repeat pr-6 disabled:cursor-not-allowed disabled:opacity-50`;

export const fieldLabel = "text-[0.75rem] uppercase tracking-[0.35em] text-bone/55";
