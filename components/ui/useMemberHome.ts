"use client";

import { useEffect, useState } from "react";
import type { MemberHome } from "@/app/auth/member/route";

/**
 * Where a signed-in visitor's own pages are, for the landing header; null when
 * signed out or not known yet. The landing page is static, so it asks the server,
 * and only when this browser holds a session cookie at all.
 */
export function useMemberHome() {
  const [home, setHome] = useState<MemberHome | null>(null);

  useEffect(() => {
    if (!/(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie)) return;
    const abort = new AbortController();
    fetch("/auth/member", { signal: abort.signal })
      .then((res) => (res.ok ? (res.json() as Promise<MemberHome | null>) : null))
      .then((found) => setHome(found))
      .catch(() => {});
    return () => abort.abort();
  }, []);

  return home;
}
