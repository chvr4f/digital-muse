"use client";

import { useEffect, useRef, useState } from "react";
import { checkSlug, type SlugCheck } from "@/app/onboarding/actions";
import { slugProblem } from "@/lib/slug";

export type SlugStatus = SlugCheck["status"] | "idle" | "checking";

/**
 * Is this museum address free? Empty, unchanged (`current`) or malformed
 * addresses are answered at once; anything else is asked a moment after typing
 * stops, ignoring answers that arrive out of order.
 */
export function useSlugCheck(slug: string, current?: string | null): { status: SlugStatus; message?: string } {
  const [remote, setRemote] = useState<{ slug: string } & SlugCheck>();
  const latest = useRef(0);

  const problem = slug ? slugProblem(slug) : null;
  const local: { status: SlugStatus; message?: string } | null = !slug
    ? { status: "idle" }
    : current && slug === current
      ? { status: "available" }
      : problem
        ? { status: "invalid", message: problem }
        : null;
  const needsCheck = local === null;

  useEffect(() => {
    if (!needsCheck) return;
    const id = ++latest.current;
    const timer = setTimeout(async () => {
      const result = await checkSlug(slug).catch(
        () => ({ status: "error", message: "Couldn't check just now." }) as SlugCheck,
      );
      if (id === latest.current) setRemote({ slug, ...result });
    }, 380);
    return () => clearTimeout(timer);
  }, [slug, needsCheck]);

  if (local) return local;
  return remote?.slug === slug ? { status: remote.status, message: remote.message } : { status: "checking" };
}

/** Keeps what's typed into an address field to what an address may contain. */
export function cleanSlugInput(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-{2,}/g, "-")
    .slice(0, 40);
}
