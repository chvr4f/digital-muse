"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { cameByEmailLink } from "@/lib/dal";
import { SITE_URL } from "@/lib/site";
import {
  fieldErrors,
  forgotSchema,
  joinSchema,
  newPasswordSchema,
  oauthSchema,
  resendSchema,
  safeNext,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

/** What the sign-in and sign-up forms show after an attempt. */
export type AuthState = {
  status?: "error" | "check-email" | "resent" | "done";
  /** A message about the whole attempt. */
  message?: string;
  /** The first problem with each field. */
  fields?: Record<string, string>;
  /** What was typed, so a failed attempt doesn't empty the form. */
  values?: { email?: string; displayName?: string };
  /** Offer to send the confirmation email again. */
  canResend?: boolean;
  email?: string;
};

/** The address this request came in on, for links that must come back here (emails, OAuth). */
async function origin() {
  const h = await headers();
  const fromHeader = h.get("origin");
  if (fromHeader) return fromHeader;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? "http"}://${host}`;
  return SITE_URL.origin;
}

function friendly(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in your inbox.";
    case "user_already_exists":
    case "email_exists":
      return "There's already an account under this email. Sign in instead.";
    case "weak_password":
      return "Choose a stronger password: longer, and harder to guess.";
    case "email_address_invalid":
      return "That email address can't receive mail.";
    case "same_password":
      return "That's the password you already have. Choose a new one.";
    case "over_email_send_rate_limit":
      return "We've sent a lot of emails to this address. Wait a minute, then try again.";
    case "over_request_rate_limit":
      return "Too many attempts. Wait a minute, then try again.";
    case "signup_disabled":
      return "New memberships are paused for the moment.";
    default:
      console.error("[auth]", error.code, error.message);
      return "Something went wrong on our side. Try again in a moment.";
  }
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  const typedEmail = String(formData.get("email") ?? "");
  if (!parsed.success) {
    return { status: "error", fields: fieldErrors(parsed.error), values: { email: typedEmail } };
  }

  const { email, password, next } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      status: "error",
      message: friendly(error),
      canResend: error.code === "email_not_confirmed",
      values: { email },
      email,
    };
  }

  // /studio sends members without a finished museum on to /onboarding.
  redirect(safeNext(next, "/studio"));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  const values = {
    email: String(formData.get("email") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
  };
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values };

  const { displayName, email, password, plan } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: await confirmLink("/onboarding"),
      // handle_new_user() copies these into the profile; the plan itself stays Resident until billing exists.
      // wants_museum: until the museum exists, signing in leads back to onboarding rather than /me.
      data: { display_name: displayName, requested_plan: plan, wants_museum: true },
    },
  });
  if (error) return { status: "error", message: friendly(error), values };

  // With email confirmation off (some hosted setups) the member is signed in straight away.
  if (data.session) redirect("/onboarding");
  return { status: "check-email", email };
}

/** Where a confirmation link lands: /auth/callback, then `next`. */
async function confirmLink(next: string) {
  return `${await origin()}/auth/callback?next=${encodeURIComponent(next)}&via=email`;
}

/** A visitor's account: name, email and password, no museum. They come back to `next` (the museum they were in). */
export async function joinAsCollector(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = joinSchema.safeParse(Object.fromEntries(formData));
  const values = {
    email: String(formData.get("email") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
  };
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values };

  const { displayName, email, password } = parsed.data;
  const next = safeNext(parsed.data.next, "/me");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: await confirmLink(next), data: { display_name: displayName } },
  });
  if (error) return { status: "error", message: friendly(error), values };

  if (data.session) redirect(next);
  return { status: "check-email", email };
}

export async function resendConfirmation(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = resendSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Enter your email address first." };

  const { email } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    // /studio sends artists on to onboarding and collectors to /me
    options: { emailRedirectTo: await confirmLink(safeNext(parsed.data.next, "/studio")) },
  });
  if (error) return { status: "error", message: friendly(error), email };
  return { status: "resent", email };
}

/**
 * Emails a link to choose a new password. The answer is the same whether or not there's an
 * account under the address, so the form can't be used to find out who is a member.
 */
export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  const typed = String(formData.get("email") ?? "");
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: { email: typed } };

  const { email } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: await confirmLink("/reset") });
  if (error) {
    // sending too often is the only thing worth saying; anything else stays in the log
    if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
      return { status: "error", message: friendly(error), values: { email } };
    }
    console.error("[auth] reset", error.code, error.message);
  }
  return { status: "check-email", email };
}

/** The page the emailed link opens: sets the new password, and signs out every other device. */
export async function chooseNewPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error) };
  if (!(await cameByEmailLink())) {
    return { status: "error", message: "This link has expired. Ask for a new one, and choose your password within the hour." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: friendly(error) };
  await supabase.auth.signOut({ scope: "others" });
  redirect("/studio");
}

/** Whether the Supabase project has Google sign-in switched on (Auth > Providers). */
async function googleEnabled() {
  const { url, key } = supabaseEnv();
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, cache: "no-store" });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: Record<string, boolean> };
    return Boolean(settings.external?.google);
  } catch {
    return false;
  }
}

export async function signInWithGoogle(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = oauthSchema.safeParse(Object.fromEntries(formData));
  const next = safeNext(parsed.success ? parsed.data.next : undefined, "/studio");
  const plan = parsed.success ? parsed.data.plan : undefined;

  if (!(await googleEnabled())) {
    return { status: "error", message: "Google sign-in isn't switched on yet. Use your email for now." };
  }

  const callback = new URL("/auth/callback", await origin());
  callback.searchParams.set("next", next);
  if (plan) callback.searchParams.set("plan", plan);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) {
    return { status: "error", message: error ? friendly(error) : "Couldn't reach Google. Try again." };
  }
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
