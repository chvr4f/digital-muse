const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const followers = (count: number) => (count === 1 ? "follower" : "followers");

/**
 * "Follow", with the follower count; "Following" once the visitor follows. The
 * button's name is what it shows, with the artist and the word "followers" for
 * screen readers ("Following Rosa Ortega, 13 followers").
 */
export default function FollowButton({
  following,
  count,
  name,
  onToggle,
}: {
  following: boolean;
  count: number;
  /** The artist's name, for the button's name. */
  name: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`btn-ghost btn-compact shrink-0 gap-3! ${following ? "border-gilt/70! bg-gilt/10! text-gilt!" : ""}`}
    >
      <span>{following ? "Following" : "Follow"}</span>
      <span className="sr-only"> {name},</span>
      <span aria-hidden className="h-3 w-px bg-current opacity-30" />
      <span className="text-[0.6875rem] tracking-normal text-bone/70 lining-nums">
        <span aria-hidden>{compact.format(count)}</span>
        <span className="sr-only">{` ${count} ${followers(count)}`}</span>
      </span>
    </button>
  );
}

/** What the artist sees in their own museum: how many follow them, to read, not to press. */
export function FollowerCount({ count }: { count: number }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-4 py-2.5 text-[0.625rem] uppercase tracking-[0.28em] lining-nums ${
        count ? "border-gilt/25 text-gilt" : "border-bone/10 text-bone/45"
      }`}
    >
      {count ? `${count} ${followers(count)}` : "No followers yet"}
    </span>
  );
}
