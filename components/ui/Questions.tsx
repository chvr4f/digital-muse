import type { Question } from "@/lib/faq";
import Icon from "./Icon";

/** Questions that open to their answers; the browser finds words inside the closed ones too. */
export default function Questions({ questions, className = "" }: { questions: Question[]; className?: string }) {
  return (
    <div className={`divide-y divide-bone/10 border-y border-bone/10 text-left ${className}`}>
      {questions.map(({ q, a }) => (
        <details key={q} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 py-4 text-base font-medium leading-snug text-bone transition-colors hover:text-gilt-bright focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt md:text-[1.0625rem] [&::-webkit-details-marker]:hidden">
            {q}
            <Icon name="chevron" className="h-4 w-4 shrink-0 text-gilt transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <p className="max-w-[40rem] pb-6 pr-8 text-base leading-[1.7] text-ash">{a}</p>
        </details>
      ))}
    </div>
  );
}
