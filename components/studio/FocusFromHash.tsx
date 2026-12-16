"use client";

import { useEffect } from "react";

/**
 * Brings the field named in the address's #hash into view and puts the cursor
 * in it ("/studio/settings#profile-bio"). The page streams in after its loading
 * skeleton, so the browser's own jump to the hash finds nothing to jump to.
 */
export default function FocusFromHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const field = id ? document.getElementById(id) : null;
    if (!field) return;
    field.scrollIntoView({ block: "center" });
    field.focus({ preventScroll: true });
  }, []);
  return null;
}
