"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type AuthState } from "@/app/auth/actions";
import { Field, FormNotice, textLink } from "./fields";

/** Asks for the link. What it says afterwards is the same with or without an account under the address. */
export default function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  const sent = state.status === "check-email";

  return (
    <div className="flex w-full flex-col gap-6 text-left">
      {sent ? (
        <FormNotice tone="info">
          If there&apos;s an account under {state.email}, a link is on its way. It works once, for an hour. Nothing yet? Look in
          your spam folder, or send it again.
        </FormNotice>
      ) : null}
      <form action={action} className="flex flex-col gap-5" noValidate>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.values?.email ?? state.email}
          error={state.fields?.email}
        />
        <FormNotice>{state.message}</FormNotice>
        <button type="submit" disabled={pending} className={`${sent ? "btn-ghost" : "btn-primary"} justify-center disabled:opacity-70`}>
          {pending ? "Sending…" : sent ? "Send it again" : "Send the link"}
        </button>
      </form>
      <p className="text-ui text-ash">
        Remembered it?{" "}
        <Link href="/login" className={textLink}>
          Sign in
        </Link>
      </p>
    </div>
  );
}
