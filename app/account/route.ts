import { NextResponse, type NextRequest } from "next/server";
import { ONBOARDING_DONE, getCurrentUser, getMuseum } from "@/lib/dal";

/** "Your account", wherever that is for this member: the Studio's settings, or /me. Links in emails come here. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login?next=/account", origin));
  const museum = await getMuseum(user.id);
  const target = new URL(museum && museum.onboarding_step >= ONBOARDING_DONE ? "/studio/settings" : "/me", origin);
  const email = searchParams.get("email");
  if (email === "half" || email === "done") target.searchParams.set("email", email);
  target.hash = "account";
  return NextResponse.redirect(target);
}
