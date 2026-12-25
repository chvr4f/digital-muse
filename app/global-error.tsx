"use client";

import { useEffect } from "react";

/** The last resort, when even the page's frame fails. It has none of the site's styles, so it brings its own. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1.5rem",
          padding: "2rem",
          boxSizing: "border-box",
          background: "#09090b",
          color: "#ece7dd",
          fontFamily: "Georgia, serif",
          textAlign: "center",
        }}
      >
        <title>Something went wrong · Muse</title>
        <h1 style={{ margin: 0, fontWeight: 400, fontSize: "clamp(2rem, 5vw, 3.2rem)" }}>The lights went out.</h1>
        <p role="alert" style={{ margin: 0, maxWidth: "28rem", lineHeight: 1.6, opacity: 0.8 }}>
          Something on our side failed. Trying again usually brings them back.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            border: 0,
            borderRadius: 999,
            padding: "0.9rem 2.2rem",
            font: "inherit",
            color: "#0c0b09",
            background: "#d9ba8c",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
