import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // TODO(subdomains): when the host is <slug>.muse.app, rewrite to /m/<slug> here
  // (NextResponse.rewrite), keeping the session refresh below for the owner's preview.
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except Next internals, the 3D assets and other static files.
    "/((?!_next/static|_next/image|favicon.ico|models/|draco/|textures/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|glb|gltf|hdr|ktx2|bin|wasm|js|css|woff2?|txt|xml)$).*)",
  ],
};
