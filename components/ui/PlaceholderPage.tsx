import type { ReactNode } from "react";

/** The centered editorial block shared by the placeholder pages (signup, login, demo, contact). */
export default function PlaceholderPage({
  label,
  title,
  children,
}: {
  label: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex w-full max-w-2xl flex-col items-center text-center">
      <p className="museum-label mb-6">{label}</p>
      <h1 className="headline text-bone" style={{ fontSize: "clamp(2.4rem, 5.5vw, 4.6rem)" }}>
        {title}
      </h1>
      <div className="gilt-rule mx-auto my-8 w-24" />
      {children}
    </div>
  );
}

/** Body copy in the landing page's voice. */
export function Lede({ children }: { children: ReactNode }) {
  return <p className="max-w-md text-sm font-light leading-relaxed text-bone/60 md:text-base">{children}</p>;
}

/** A row of the landing page's pill buttons. */
export function Actions({ children, className = "mt-12" }: { children: ReactNode; className?: string }) {
  return <div className={`${className} flex flex-col items-center gap-4 sm:flex-row`}>{children}</div>;
}
