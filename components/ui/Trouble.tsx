"use client";

import { useEffect } from "react";
import QuietPage from "./QuietPage";

/** What an error boundary shows: what happened, a way to try again, and a reference that matches the server's log. */
export default function Trouble({
  error,
  retry,
  title = "The lights went out.",
  message = "Something on our side failed. Trying again usually brings them back.",
  home = "/",
  homeLabel = "Back to Muse",
  inside = false,
}: {
  error: unknown;
  retry: () => void;
  title?: string;
  message?: string;
  /** Inside a page that keeps its own frame (the Studio). */
  inside?: boolean;
  home?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <QuietPage
      inside={inside}
      label="Something went wrong"
      title={title}
      actions={
        <>
          <button type="button" onClick={() => retry()} className="btn-primary">
            Try again
          </button>
          {/* a plain link: a full page load leaves whatever broke behind */}
          <a href={home} className="btn-ghost">
            {homeLabel}
          </a>
        </>
      }
    >
      <p role="alert">{message}</p>
      {digest ? <p className="mt-4 text-xs text-bone/50">Reference {digest}</p> : null}
    </QuietPage>
  );
}
