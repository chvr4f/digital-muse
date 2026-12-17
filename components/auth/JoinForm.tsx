"use client";

import type { ReactNode } from "react";
import { useActionState } from "react";
import { joinAsCollector, type AuthState } from "@/app/auth/actions";
import { Field, FormNotice, OrRule } from "./fields";
import GoogleButton from "./GoogleButton";
import ResendButton from "./ResendButton";

/**
 * A visitor's account ("collector"): name, email and password, or Google. No
 * museum and no onboarding: the confirmation link (or Google) brings them back to
 * `next`, which is the museum they were in when they joined from one.
 */
export default function JoinForm({ next, footer }: { next?: string; footer?: ReactNode }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(joinAsCollector, {});

  if (state.status === "check-email" && state.email) {
    return (
      <div className="flex w-full flex-col gap-6 text-left">
        <p className="museum-label">Check your inbox</p>
        <p className="font-display text-3xl font-light leading-snug text-bone">
          We sent a link to <span className="italic text-gilt">{state.email}</span>.
        </p>
        <p className="text-sm font-light leading-relaxed text-bone/60">
          Open it to confirm your address{next?.startsWith("/m/") ? " and you'll be back in this museum, signed in" : ""}.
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
        <ResendButton email={state.email} next={next} />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-8 text-left">
      <form action={action} className="flex flex-col gap-7" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}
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
          {pending ? "Joining…" : "Join"}
        </button>
      </form>

      <OrRule />
      <GoogleButton next={next ?? "/me"} />
      {footer}
    </div>
  );
}
