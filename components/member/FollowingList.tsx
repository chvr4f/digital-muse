"use client";

import { useState } from "react";
import Link from "next/link";
import { toggleFollow } from "@/app/m/[slug]/actions";
import type { FollowedMuseum } from "@/app/me/data";
import { FormNotice } from "@/components/auth/fields";
import { Initial } from "@/components/museum/GuestbookPanel";

const smallButton =
  "text-[0.625rem] uppercase tracking-[0.3em] transition-colors disabled:cursor-wait disabled:opacity-40";

/**
 * The museums a member follows. Unfollowing keeps the row (dimmed, with "Follow
 * again"), so a slip is one click to undo and focus stays where it was.
 */
export default function FollowingList({ initial }: { initial: FollowedMuseum[] }) {
  const [rows, setRows] = useState(() => initial.map((f) => ({ ...f, following: true })));
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const toggle = async (artistId: string, follow: boolean) => {
    setBusy(artistId);
    setNotice(null);
    const result = await toggleFollow({ artistId, follow }).catch(() => null);
    setBusy(null);
    if (!result?.ok) {
      setNotice(result?.error ?? "Couldn't reach the museum. Check your connection and try again.");
      return;
    }
    setRows((all) =>
      all.map((r) =>
        r.artistId === artistId
          ? { ...r, following: result.following, museum: r.museum && { ...r.museum, followers: result.count } }
          : r,
      ),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <FormNotice>{notice}</FormNotice>
      <ul className="flex flex-col">
        {rows.map((row) => {
          const name = row.artist ?? row.museum?.name ?? "An artist";
          return (
            <li
              key={row.artistId}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-bone/8 py-4 last:border-b-0"
            >
              <div className={`flex min-w-0 items-center gap-4 transition-opacity ${row.following ? "" : "opacity-45"}`}>
                <Initial name={name} src={row.avatarUrl} size="h-10 w-10" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-light text-bone">
                    {row.museum?.name ?? "A museum closed for now"}
                  </p>
                  <p className="truncate text-xs font-light text-bone/50 lining-nums">
                    {row.artist ? `${row.artist} · ` : ""}
                    {row.museum
                      ? `${row.museum.followers} ${row.museum.followers === 1 ? "follower" : "followers"}`
                      : "You'll hear when it opens again"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-5">
                {row.museum ? (
                  <Link href={`/m/${row.museum.slug}`} className="btn-ghost btn-compact">
                    Visit<span className="sr-only"> {row.museum.name}</span>
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => void toggle(row.artistId, !row.following)}
                  disabled={busy === row.artistId}
                  className={`${smallButton} ${row.following ? "text-bone/50 hover:text-ember" : "text-gilt hover:text-bone"}`}
                >
                  {row.following ? "Unfollow" : "Follow again"}
                  <span className="sr-only"> {name}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
