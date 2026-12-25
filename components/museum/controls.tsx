"use client";

import type { MuseumViewer, PublicMuseum, PublicPiece } from "./types";
import FollowButton, { FollowerCount } from "./FollowButton";
import type { useFollow } from "./useFollow";

/** Follow, with the count; the artist reads the count in their own museum. */
export function FollowControl({
  museum,
  viewer,
  follow,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  follow: ReturnType<typeof useFollow>;
}) {
  if (viewer?.isOwner) return <FollowerCount count={museum.followerCount} />;
  if (museum.preview || museum.demo) return null;
  return (
    <FollowButton
      following={follow.following}
      count={follow.count}
      name={museum.artist.name}
      onToggle={() => void follow.toggle()}
    />
  );
}

const enquireLink =
  "inline-block border-b border-gilt/50 pb-1 text-[0.6875rem] uppercase tracking-[0.3em] text-gilt transition-colors duration-300 hover:border-gilt";

/** For a piece that is for sale: write here where the artist keeps an inbox, else by email, else at their website. */
export function EnquireControl({
  museum,
  viewer,
  piece,
  onEnquire,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  piece: PublicPiece;
  onEnquire: () => void;
}) {
  const { email, website } = museum.artist;
  const title = piece.title || "Untitled";
  if (museum.takesEnquiries && !viewer?.isOwner && !museum.preview) {
    return (
      <button type="button" onClick={onEnquire} aria-haspopup="dialog" aria-label={`Enquire about “${title}”`} className={enquireLink}>
        Enquire
      </button>
    );
  }
  if (email) {
    return (
      <a href={`mailto:${email}?subject=${encodeURIComponent(`About “${title}”`)}`} aria-label={`Enquire about “${title}”`} className={enquireLink}>
        Enquire
      </a>
    );
  }
  if (website) {
    return (
      <a href={website} target="_blank" rel="noopener noreferrer" aria-label={`Enquire about “${title}”`} className={enquireLink}>
        Enquire
      </a>
    );
  }
  return (
    <span className="rounded-full border border-bone/15 px-3 py-1 text-[0.5625rem] uppercase tracking-[0.28em] text-bone/50">For sale</span>
  );
}

/** The red dot, as galleries mark what has found its owner. */
export function SoldMark() {
  return (
    <span className="flex items-center gap-2.5 text-[0.6875rem] uppercase tracking-[0.3em] text-bone/70">
      <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-[#b3261e]" />
      Sold
    </span>
  );
}
