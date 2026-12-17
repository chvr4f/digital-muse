/** The admire mark: a four-pointed gilt star, drawn open or filled. */
export default function AdmireMark({ filled, className = "" }: { filled: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={`h-3 w-3 shrink-0 ${className}`}>
      <path
        d="M6 .6 7.35 4.65 11.4 6 7.35 7.35 6 11.4 4.65 7.35.6 6 4.65 4.65Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** What the artist sees on their own work: the count, to read, not to press. */
export function AdmireCount({ count }: { count: number }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 ${
        count ? "border-gilt/25 text-gilt" : "border-bone/10 text-bone/45"
      }`}
    >
      <AdmireMark filled={count > 0} />
      <span className="text-[0.5625rem] uppercase tracking-[0.28em] lining-nums">
        {count ? `${count} ${count === 1 ? "admire" : "admires"}` : "No admires yet"}
      </span>
    </span>
  );
}
