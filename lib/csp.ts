import { supabaseEnv } from "./supabase/env";

/**
 * The Content-Security-Policy: which places a page may load from and talk to.
 *
 * Pages rendered per request (the Studio, members' museums, sign-in) get a fresh nonce, so
 * only scripts this server wrote can run there, whatever a member manages to put on a page.
 * Pages built ahead of time (the landing page, the demo) hold no member's content and can't
 * carry a nonce, so they allow the inline scripts Next.js writes into them.
 */

/** Rendered per request: these can carry a nonce. */
const DYNAMIC = ["/studio", "/onboarding", "/me", "/admin", "/m", "/login", "/signup", "/join", "/reset", "/contact"];
/** Museums may be shown inside an artist's own site (the Studio gives them the code). */
const EMBEDDABLE = ["/m", "/demo"];

const under = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export function takesNonce(pathname: string) {
  return under(pathname, DYNAMIC);
}

export function contentSecurityPolicy(pathname: string, nonce: string | null) {
  const dev = process.env.NODE_ENV === "development";
  const supabase = new URL(supabaseEnv().url);
  const socket = `${supabase.protocol === "https:" ? "wss" : "ws"}://${supabase.host}`;
  // local Supabase: pictures in test data may sit on another local port
  const local = ["localhost", "127.0.0.1"].includes(supabase.hostname) ? ["http://localhost:*", "http://127.0.0.1:*"] : [];

  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      ...(nonce ? [`'nonce-${nonce}'`, "'strict-dynamic'"] : ["'unsafe-inline'"]),
      "'wasm-unsafe-eval'", // the Draco decoder for the landing page's statues
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "worker-src": ["'self'", "blob:"],
    // style attributes are everywhere in the 2D wall drawings
    "style-src": ["'self'", "'unsafe-inline'"],
    // members' pictures, and the portraits Google hands over at sign-in
    "img-src": ["'self'", "data:", "blob:", supabase.origin, "https://*.googleusercontent.com", ...local],
    "media-src": ["'self'", "blob:", supabase.origin],
    "font-src": ["'self'"],
    "connect-src": ["'self'", "blob:", "data:", supabase.origin, socket, ...local, ...(dev ? ["ws:"] : [])],
    // signing in with Google without JavaScript is a form that is redirected there
    "form-action": ["'self'", supabase.origin, "https://accounts.google.com"],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-ancestors": under(pathname, EMBEDDABLE) ? ["*"] : ["'self'"],
  };
  return Object.entries(policy)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
