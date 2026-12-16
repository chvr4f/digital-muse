"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type AuthState } from "@/app/auth/actions";
import type { Billing, PlanSlug } from "@/lib/plans";
import { Field, FormNotice, OrRule } from "./fields";
import GoogleButton from "./GoogleButton";
import ResendButton from "./ResendButton";

export default function SignupForm({ plan, billing, cta }: { plan: PlanSlug; billing: Billing; cta: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  if (state.status === "check-email" && state.email) {
    return (
      <div className="flex w-full max-w-sm flex-col gap-6 text-left">
        <p className="museum-label">Check your inbox</p>
        <p className="font-display text-3xl font-light leading-snug text-bone">
          We sent a link to <span className="italic text-gilt">{state.email}</span>.
        </p>
        <p className="text-sm font-light leading-relaxed text-bone/60">
          Open it to confirm your address and we&apos;ll take you straight to your first room.
        </p>
        {process.env.NODE_ENV === "development" ? (
          <p className="text-xs font-light text-bone/45">
            Local development: the email is in Mailpit at{" "}
            <a href="http://127.0.0.1:54324" target="_blank" rel="noreferrer" className="nav-link text-bone/70">
              127.0.0.1:54324
            </a>
            .
          </p>
        ) : null}
        <ResendButton email={state.email} />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-8 text-left">
      <form action={action} className="flex flex-col gap-7" noValidate>
        <input type="hidden" name="plan" value={plan} />
        <input type="hidden" name="billing" value={billing} />
        <Field
          label="Your name"
          name="displayName"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={state.values?.displayName}
          error={state.fields?.displayName}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email}
          error={state.fields?.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          hint="At least 8 characters."
          error={state.fields?.password}
        />
        <FormNotice>{state.message}</FormNotice>
        <button type="submit" disabled={pending} className="btn-primary justify-center disabled:opacity-70">
          {pending ? "Opening your museum…" : cta}
        </button>
      </form>

      <OrRule />
      <GoogleButton next="/onboarding" plan={plan} />

      <p className="text-center text-[0.8125rem] font-light text-bone/55">
        Already a member?{" "}
        <Link href="/login" className="nav-link text-bone transition-colors hover:text-gilt">
          Sign in
        </Link>
      </p>
    </div>
  );
}
