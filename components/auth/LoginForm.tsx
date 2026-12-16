"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type AuthState } from "@/app/auth/actions";
import { signupHref } from "@/lib/plans";
import { Field, FormNotice, OrRule } from "./fields";
import GoogleButton from "./GoogleButton";
import ResendButton from "./ResendButton";

export default function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});

  return (
    <div className="flex w-full max-w-sm flex-col gap-8 text-left">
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
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={state.fields?.password}
        />
        <FormNotice>{state.message}</FormNotice>
        <button type="submit" disabled={pending} className="btn-primary justify-center disabled:opacity-70">
          {pending ? "Opening the doors…" : "Enter"}
        </button>
      </form>
      {state.canResend && state.email ? <ResendButton email={state.email} /> : null}

      <OrRule />
      <GoogleButton next={next} />

      <p className="text-center text-[0.8125rem] font-light text-bone/55">
        New here?{" "}
        <Link href={signupHref("resident")} className="nav-link text-bone transition-colors hover:text-gilt">
          Start your museum
        </Link>
      </p>
    </div>
  );
}
