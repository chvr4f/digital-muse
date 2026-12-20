import { ONBOARDING_DONE, getCurrentUser, getMuseum } from "@/lib/dal";

/** The way back to a member's own pages, worded for where they are. */
export type MemberHome = { href: string; label: string };

/** Who is asking, for the landing page's header (the page itself is static). Null when signed out. */
export async function GET() {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user) return Response.json(null, { headers });

  const museum = await getMuseum(user.id);
  const home: MemberHome = museum
    ? museum.onboarding_step >= ONBOARDING_DONE
      ? { href: "/studio", label: "Open Your Studio" }
      : { href: "/onboarding", label: "Finish Your Museum" }
    : user.wantsMuseum
      ? { href: "/onboarding", label: "Finish Your Museum" }
      : { href: "/me", label: "Your Account" };
  return Response.json(home, { headers });
}
