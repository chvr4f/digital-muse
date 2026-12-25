/**
 * Whether this page stands inside someone else's site (the Studio gives artists the code).
 * Browsers keep no sign-in there, so what needs a member has to happen on Muse itself.
 */
export function framedElsewhere() {
  if (typeof window === "undefined" || !window.top || window.self === window.top) return false;
  try {
    return window.top.location.origin !== window.location.origin;
  } catch {
    // another site's address can't be read
    return true;
  }
}
