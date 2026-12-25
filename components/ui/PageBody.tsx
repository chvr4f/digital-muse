import type { ReactNode } from "react";

/** A page's column: the same margins and the same top line on every page of the site. */
export function PageBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-5 pb-24 pt-10 md:px-10 md:pb-32 md:pt-16 ${className}`}>{children}</div>;
}

/** A page's name and what it's for. `aside` sits across from it on wide screens (a button, a link). */
export function PageTitle({ title, lede, aside }: { title: ReactNode; lede?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
      <div className="max-w-2xl">
        <h1 className="headline text-bone" style={{ fontSize: "clamp(2.6rem, 5.4vw, 4.25rem)" }}>
          {title}
        </h1>
        {lede ? <p className="mt-5 max-w-[36rem] text-base leading-relaxed text-ash md:text-lg">{lede}</p> : null}
      </div>
      {aside ? <div className="flex shrink-0 flex-wrap items-center gap-3">{aside}</div> : null}
    </div>
  );
}
