import type { NextRequest } from "next/server";
import { contentSecurityPolicy, takesNonce } from "@/lib/csp";
import { updateSession } from "@/lib/supabase/proxy";
import { VISITOR_COOKIE, VISITOR_COOKIE_MAX_AGE } from "@/lib/visitor";

export async function proxy(request: NextRequest) {
  // TODO(subdomains): when the host is <slug>.muse.app, rewrite to /m/<slug> here
  // (NextResponse.rewrite), keeping the session refresh below for the owner's preview.
  const { pathname } = request.nextUrl;

  // Next.js reads the nonce from the policy on the request and puts it on the scripts it writes
  const nonce = takesNonce(pathname) ? btoa(crypto.randomUUID()) : null;
  const policy = contentSecurityPolicy(pathname, nonce);
  if (nonce) request.headers.set("content-security-policy", policy);
  else request.headers.delete("content-security-policy");

  // A first visit to a museum gets an anonymous visitor id, on the request too, so the
  // page can count this very visit.
  const newVisitor =
    pathname.startsWith("/m/") && !request.cookies.has(VISITOR_COOKIE) ? crypto.randomUUID() : null;
  if (newVisitor) request.cookies.set(VISITOR_COOKIE, newVisitor);

  const response = await updateSession(request);
  response.headers.set("Content-Security-Policy", policy);
  if (newVisitor) {
    response.cookies.set(VISITOR_COOKIE, newVisitor, {
      path: "/m",
      maxAge: VISITOR_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except Next internals, the 3D assets and other static files.
    "/((?!_next/static|_next/image|favicon.ico|models/|draco/|textures/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|glb|gltf|hdr|ktx2|bin|wasm|js|css|woff2?|txt|xml)$).*)",
  ],
};
