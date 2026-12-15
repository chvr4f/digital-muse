/** Site-wide constants. */

// TODO: replace with the real inbox before launch.
export const CONTACT_EMAIL = "hello@example.com";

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
