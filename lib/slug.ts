import { SITE_URL } from "./site";

/** 3–40 characters: lowercase letters, digits and inner hyphens. Same rule as the museums table. */
export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

/** Addresses the app needs for itself. Keep in step with is_reserved_slug() in the SQL migration. */
export const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "assets", "auth", "blog", "credits", "demo", "docs", "help",
  "login", "logout", "m", "mail", "muse", "onboarding", "pricing", "privacy", "signup",
  "static", "status", "studio", "support", "terms", "www",
]);

/** "Atelier Noir — Études" → "atelier-noir-etudes" */
export function slugify(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/** Why a slug can't be used, before asking the database whether it's taken. */
export function slugProblem(slug: string): string | null {
  if (slug.length < 3) return "Use at least 3 characters.";
  if (slug.length > 40) return "Keep it under 40 characters.";
  if (!SLUG_PATTERN.test(slug)) return "Use lowercase letters, numbers and hyphens (not at the ends).";
  if (RESERVED_SLUGS.has(slug)) return "That address is reserved for Muse itself.";
  return null;
}

/** The address visitors will see. */
export function museumDomain(slug: string) {
  return `${slug}.muse.app`;
}

/**
 * The address that works today.
 * TODO(subdomains): serve {slug}.muse.app with a rewrite in proxy.ts and return that instead.
 */
export function museumUrl(slug: string, origin: string | URL = SITE_URL) {
  return new URL(`/m/${slug}`, origin).toString();
}
