"use client";

import { useState } from "react";
import { moreGuestbook, signGuestbook, type SignResult } from "@/app/m/[slug]/actions";
import type { PublicGuestbook } from "./types";

/** A museum's guestbook as it grows here: older pages loaded on request, new entries on top. */
export function useGuestbook(museumId: string, initial: PublicGuestbook) {
  const [entries, setEntries] = useState(initial.entries);
  const [more, setMore] = useState(initial.more);
  const [total, setTotal] = useState(initial.total);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMore = async () => {
    const last = entries[entries.length - 1];
    if (!last || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    const result = await moreGuestbook({ museumId, before: last.createdAt }).catch(() => null);
    setLoadingMore(false);
    if (!result?.ok) return setLoadError("Couldn't load more entries. Try again.");
    setEntries((prev) => [...prev, ...result.entries.filter((e) => !prev.some((p) => p.id === e.id))]);
    setMore(result.more);
  };

  const sign = async (body: string): Promise<SignResult | null> => {
    const result = await signGuestbook({ museumId, body }).catch(() => null);
    if (result?.ok) {
      setEntries((prev) => [result.entry, ...prev]);
      setTotal((n) => n + 1);
    }
    return result;
  };

  return { entries, more, total, loadingMore, loadError, loadMore, sign };
}

export type Guestbook = ReturnType<typeof useGuestbook>;
