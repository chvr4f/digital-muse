/**
 * The anonymous visitor id: a random value in an httpOnly cookie, set by proxy.ts
 * the first time someone opens a museum. Only its HMAC (with the museum's id) is
 * ever stored, so a visit can be counted once a day without knowing who it was.
 */
export const VISITOR_COOKIE = "muse_vid";
export const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
