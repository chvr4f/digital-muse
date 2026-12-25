"use client";

import { useEffect, useState } from "react";
import type { MemberHome } from "@/lib/memberHome";

/**
 * Where a signed-in visitor's own pages are, for the landing header; null when
 * signed out or not known yet. The landing page is static, so it asks the server,
 * and only when this browser holds a session cookie at all. `ask` false: the page knows already.
 */
export function useMemberHome(ask = true) {
  const [home, setHome] = useState<MemberHome | null>(null);

  useEffect(() => {
    if (!ask || !/(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) return;
    const abort = new AbortController();
    fetch("/auth/member", { signal: abort.signal })
      .then((res) => (res.ok ? (res.json() as Promise<MemberHome | null>) : null))
      .then((found) => setHome(found))
      .catch(() => {});
    return () => abort.abort();
  }, [ask]);

  return home;
}
