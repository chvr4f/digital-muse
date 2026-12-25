"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { signIn, type AuthState } from "@/app/auth/actions";
import { signupHref } from "@/lib/plans";
import { Field, FormNotice, OrRule } from "./fields";
import GoogleButton from "./GoogleButton";
import ResendButton from "./ResendButton";

/** Email and password, or Google. `footer` replaces the links under the form (the museum's sign-in card has its own). */
export default function LoginForm({ next, footer }: { next?: string; footer?: ReactNode }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});

  return (
    <div className="flex w-full flex-col gap-8 text-left">
      <form action={action} className="flex flex-col gap-7" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}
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
        <div className="flex flex-col gap-3">
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            error={state.fields?.password}
          />
          <Link
            href="/forgot"
            className="self-end py-1 text-xs font-light text-bone/55 underline decoration-bone/20 underline-offset-4 transition-colors hover:text-gilt"
          >
            Forgotten your password?
          </Link>
        </div>
        <FormNotice>{state.message}</FormNotice>
        <button type="submit" disabled={pending} className="btn-primary justify-center disabled:opacity-70">
          {pending ? "Opening the doors…" : "Enter"}
        </button>
      </form>
      {state.canResend && state.email ? <ResendButton email={state.email} next={next} /> : null}

      <OrRule />
      <GoogleButton next={next} />

      {footer ?? (
        <p className="text-center text-[0.8125rem] font-light leading-relaxed text-bone/55">
          New here?{" "}
          <Link href={signupHref("resident")} className="nav-link text-bone transition-colors hover:text-gilt">
            Start your museum
          </Link>{" "}
          or{" "}
          <Link href="/join" className="nav-link text-bone transition-colors hover:text-gilt">
            join as a collector
          </Link>
        </p>
      )}
    </div>
  );
}
