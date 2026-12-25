import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation/auth";
import { isPlanSlug } from "@/lib/plans";

const OTP_TYPES: EmailOtpType[] = ["email", "signup", "magiclink", "recovery", "invite", "email_change"];

/**
 * Where email links and Google sign-in come back to.
 *   ?code=…                    Google (and the default confirmation email): trade the code for a session
 *   ?token_hash=…&type=email   our own email templates: work in any browser
 *   ?message=…                 one of the two links that move an account to a new address was opened
 *   ?next=/path                where to go afterwards (same-site paths only)
 *   ?plan=curator|patron       the plan picked on /signup before choosing Google
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"), "/studio");
  const viaEmail = searchParams.get("via") === "email";
  const toLogin = (reason: string) => NextResponse.redirect(new URL(`/login?${reason}`, origin));

  if (searchParams.get("error") || searchParams.get("error_code")) {
    return toLogin(viaEmail ? "error=link" : "error=oauth");
  }

  const supabase = await createClient();
  /** Moving to a new address takes two links; `next` is told how far along it is. */
  const emailMove = (state: "half" | "done") => {
    const to = new URL(next, origin);
    to.searchParams.set("email", state);
    return NextResponse.redirect(to);
  };
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      // An email link opened in another browser: the address is confirmed, but this browser has
      // no sign-in in progress, so ask for the password once.
      return toLogin(viaEmail ? "notice=confirmed" : "error=oauth");
    }
    if (next === "/account") return emailMove("done");
  } else if (tokenHash && OTP_TYPES.some((t) => t === type)) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (error) return toLogin("error=link");
    if (type === "email_change") return emailMove(data.session ? "done" : "half");
  } else if (viaEmail && next === "/account" && searchParams.get("message")) {
    return emailMove("half");
  } else {
    return toLogin("error=link");
  }

  // Google on the artist path (/signup → /onboarding): remember they came for a museum, as email signups do
  if (next.startsWith("/onboarding")) {
    const { data } = await supabase.auth.getUser();
    if (data.user && data.user.user_metadata?.wants_museum !== true) {
      await supabase.auth.updateUser({ data: { wants_museum: true } });
    }
  }

  const plan = searchParams.get("plan");
  if (isPlanSlug(plan) && plan !== "resident") {
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (userId) {
      await supabase.from("profiles").update({ requested_plan: plan }).eq("id", userId).is("requested_plan", null);
    }
  }

  return NextResponse.redirect(new URL(next, origin));
}
