import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** Paths that need a signed-in member. */
const PROTECTED = ["/studio", "/onboarding", "/me", "/admin", "/account"];
/** Paths a signed-in member has no reason to see. */
const GUEST_ONLY = ["/login", "/signup", "/join"];

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Refreshes the Supabase session cookie on every request and makes the optimistic
 * signed-in / signed-out redirects. Whether a member has a museum yet is a database
 * question, so the studio and onboarding layouts settle that, not this.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([header, value]) => response.headers.set(header, value));
      },
    },
  });

  // Nothing may run between creating the client and this call: it refreshes an expired session.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  let destination: URL | null = null;
  if (!signedIn && startsWithAny(pathname, PROTECTED)) {
    destination = new URL("/login", request.url);
    destination.searchParams.set("next", `${pathname}${search}`);
  } else if (signedIn && startsWithAny(pathname, GUEST_ONLY)) {
    destination = new URL("/studio", request.url);
  }
  if (!destination) return response;

  // Carry any refreshed session cookies over to the redirect.
  const redirect = NextResponse.redirect(destination);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header);
    if (value) redirect.headers.set(header, value);
  }
  return redirect;
}
