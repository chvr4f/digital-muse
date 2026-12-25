import { useRef, useState } from "react";
import { rememberIntent, returnPath } from "@/lib/intent";
import { toggleFollow } from "@/app/m/[slug]/actions";
import type { Say } from "./useNotice";
import type { MuseumViewer, PublicMuseum } from "./types";

type Follow = { following: boolean; count: number };

/** Following the artist as it changes here, over what the page arrived with. */
export function useFollow({
  museum,
  viewer,
  show,
  here,
  signIn,
  say,
}: {
  museum: PublicMuseum;
  viewer: MuseumViewer | null;
  /** The single exhibition being visited, if any: signing in comes back to it. */
  show: string | null;
  here: string;
  signIn: (ask: { reason: string; next: string }) => void;
  say: Say;
}) {
  const [follow, setFollow] = useState<Follow | null>(null);
  /** The latest request (older answers are ignored), and the last state the server confirmed. */
  const latest = useRef(0);
  const confirmed = useRef<Follow | null>(null);
  const name = museum.artist.name;
  const state: Follow = follow ?? { following: viewer?.following ?? false, count: museum.followerCount };

  /** Follow the artist or stop (`want` forces one); shown at once, then squared with what the server counted. */
  const toggle = async (want?: boolean) => {
    if (viewer?.isOwner || museum.preview) return;
    if (!viewer) {
      rememberIntent(museum.slug, { kind: "follow" });
      signIn({ reason: `Sign in to follow ${name}.`, next: returnPath(museum.slug, { kind: "follow" }, show) });
      return;
    }
    const next = want ?? !state.following;
    if (next === state.following) return;
    const seq = ++latest.current;
    say(null);
    setFollow({ following: next, count: Math.max(0, state.count + (next ? 1 : -1)) });

    const result = await toggleFollow({ artistId: museum.artistId, follow: next }).catch(() => null);
    if (result?.ok) confirmed.current = { following: result.following, count: result.count };
    if (latest.current !== seq) return; // a later click has the last word
    if (result?.ok) {
      setFollow({ following: result.following, count: result.count });
      if (result.following) say({ text: `Following ${name}. You'll hear when a new room opens.`, ok: true });
      return;
    }
    setFollow(confirmed.current ?? { following: viewer.following, count: museum.followerCount });
    if (result?.code === "signed_out") signIn({ reason: result.error, next: here });
    else say({ text: result?.error ?? "Couldn't reach the museum. Check your connection and try again." });
  };

  return { ...state, toggle };
}
