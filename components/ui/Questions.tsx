import type { Question } from "@/lib/faq";

/** Questions that open to their answers; the browser finds words inside the closed ones too. */
export default function Questions({ questions, className = "" }: { questions: Question[]; className?: string }) {
  return (
    <div className={`divide-y divide-bone/10 border-y border-bone/10 text-left ${className}`}>
      {questions.map(({ q, a }) => (
        <details key={q} className="group">
          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-5 font-display text-xl font-light leading-snug text-bone transition-colors hover:text-gilt md:text-[1.375rem] [&::-webkit-details-marker]:hidden">
            {q}
            <span aria-hidden className="shrink-0 text-gilt transition-transform duration-300 group-open:rotate-45 motion-reduce:transition-none">
              +
            </span>
          </summary>
          <p className="max-w-[38rem] pb-7 pr-8 text-[0.9375rem] font-light leading-[1.75] text-bone/80">{a}</p>
        </details>
      ))}
    </div>
  );
}
