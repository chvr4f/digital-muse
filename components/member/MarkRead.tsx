"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/app/me/actions";

/**
 * Once the page with the notifications is on screen, what it showed counts as
 * read (in the browser, not while rendering, so a prefetch marks nothing).
 */
export default function MarkRead({ upTo }: { upTo: string }) {
  useEffect(() => {
    void markNotificationsRead({ upTo }).catch(() => {});
  }, [upTo]);
  return null;
}
