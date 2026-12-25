import type { ButtonHTMLAttributes, ReactNode } from "react";

export { Thumb, ProgressLine } from "@/components/onboarding/ui";

/** The headline and lede that open each studio page, with its main actions on the right. */
export function PageHeader({
  title,
  lede,
  actions,
}: {
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8">
      <div className="min-w-0">
        <h1 className="headline break-words text-[2.25rem] text-bone md:text-[2.75rem]">{title}</h1>
        {lede ? <p className="mt-3 max-w-[38rem] text-copy text-ash text-pretty">{lede}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

/** A small tag: a plan name, a status. It wraps rather than run out of a narrow card. */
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
    gilt: "bg-gilt/12 text-gilt-bright",
    muted: "bg-bone/8 text-ash",
    open: "bg-gilt/20 text-gilt-bright",
    ember: "bg-ember/12 text-ember",
  } as const;
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-note font-medium leading-tight ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** A framed panel in the landing page's card style. */
export function Panel({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`scroll-mt-24 rounded-md border border-bone/10 bg-plaque p-5 md:p-7 ${className}`}>
      {children}
    </section>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="font-display text-[1.625rem] leading-tight text-bone">{children}</h2>
      {aside}
    </div>
  );
}

/** What a page says when there's nothing to show yet. `plain` when it already stands in a panel. */
export function EmptyState({
  title,
  children,
  action,
  plain = false,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  plain?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center gap-4 text-center ${plain ? "px-2 py-6" : "rounded-md border border-dashed border-bone/20 px-6 py-14"}`}>
      {/* a frame with nothing in it yet */}
      <span aria-hidden className="mb-2 flex h-16 w-20 items-center justify-center border-[3px] border-gilt/45 p-1.5">
        <span className="h-full w-full border border-bone/15" />
      </span>
      <p className="font-display text-[1.75rem] leading-tight text-bone text-balance">{title}</p>
      {children ? <p className="max-w-md text-copy text-ash text-pretty">{children}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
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
        <span className="text-ui font-medium text-bone">{label}</span>
        {hint ? <span className="text-note text-ash">{hint}</span> : null}
      </span>
    </button>
  );
}

/** Small text buttons (Edit, Remove, Clear…). On phones and tablets they reach 44 px tall to tap, without taking more room.
    The gilt gives way to any colour named beside it (:where weighs nothing), so a removing button can be ember. */
export const textButton =
  "max-lg:-my-3 max-lg:py-3 text-ui font-medium underline-offset-4 [:where(&)]:text-gilt transition-colors hover:text-bone hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40";

/** The boxed fields, shared with the sign-in forms (globals.css). A select draws its own arrow. */
export const inputClass = "field";
export const selectClass = "field";

export const fieldLabel = "text-ui font-medium text-ash";
