/** Site-wide constants. */

/** A public address to write to, if there is one. Without it, the contact form is the way (/contact). */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

/**
 * The site's public address, used to make the share-preview image URL absolute.
 * TODO: set NEXT_PUBLIC_SITE_URL to the real domain before launch. On Vercel the
 * production domain is picked up without it; anywhere else it falls back to localhost.
 */
export const SITE_URL = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : `http://localhost:${process.env.PORT ?? 3000}`),
);
