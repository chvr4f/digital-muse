"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setMuseumOpen } from "@/app/studio/actions";

/**
 * Opens or closes the museum. The switch flips at once and holds until the refreshed page
 * arrives with the saved value, so it never flicks back in between.
 */
export function useMuseumOpen(published: boolean) {
  const [isOpen, setOptimistic] = useOptimistic(published);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = () => {
    const next = !isOpen;
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const result = await setMuseumOpen(next);
      if (!result.ok) setError(result.error);
    });
  };

  return { isOpen, pending, error, toggle };
}
