"use client";

import { useActionState } from "react";
import { chooseNewPassword, type AuthState } from "@/app/auth/actions";
import { Field, FormNotice } from "./fields";

/** The new password, twice. On success the action goes on to the Studio (or /me). */
export default function ResetForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(chooseNewPassword, {});
  return (
    <form action={action} className="flex w-full flex-col gap-7 text-left" noValidate>
      {/* lets a password manager file the new password under the right account */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <Field
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={state.fields?.password}
      />
      <Field
        label="Once more"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        error={state.fields?.confirm}
      />
      <FormNotice>{state.message}</FormNotice>
      <button type="submit" disabled={pending} className="btn-primary justify-center disabled:opacity-70">
        {pending ? "Saving…" : "Save and enter"}
      </button>
    </form>
  );
}
