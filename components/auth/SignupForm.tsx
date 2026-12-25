"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type AuthState } from "@/app/auth/actions";
import type { Billing, PlanSlug } from "@/lib/plans";
import { Field, FormNotice, OrRule, textLink } from "./fields";
import GoogleButton from "./GoogleButton";
import ResendButton from "./ResendButton";

export default function SignupForm({ plan, billing, cta }: { plan: PlanSlug; billing: Billing; cta: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  if (state.status === "check-email" && state.email) {
    return (
      <div className="flex w-full flex-col gap-6 text-left">
                <p className="font-display text-[1.75rem] leading-snug text-bone">
          We sent a link to <span className="break-words text-gilt-bright">{state.email}</span>.
        </p>
        <p className="text-copy leading-relaxed text-ash">
          Open it to confirm your address and we&apos;ll take you straight to your first room.
        </p>
        {process.env.NODE_ENV === "development" ? (
          <p className="text-note text-stone">
            Local development: the email is in Mailpit at{" "}
            <a href="http://127.0.0.1:54324" target="_blank" rel="noreferrer" className="nav-link text-ash">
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
    <div className="flex w-full flex-col gap-6 text-left">
      <form action={action} className="flex flex-col gap-5" noValidate>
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
        <button type="submit" disabled={pending} className="btn-primary mt-1 disabled:opacity-70">
          {pending ? "Opening your museum…" : cta}
        </button>
      </form>

      <OrRule />
      <GoogleButton next="/onboarding" plan={plan} />

      <p className="text-ui text-ash">
        Already a member?{" "}
        <Link href="/login" className={textLink}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
