"use client";

import { useActionState } from "react";
import { signInWithGoogle, type AuthState } from "@/app/auth/actions";
import { FormNotice } from "./fields";

/** "Continue with Google": off to Google and back through /auth/callback. */
export default function GoogleButton({ next, plan }: { next?: string; plan?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signInWithGoogle, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {plan ? <input type="hidden" name="plan" value={plan} /> : null}
      <button type="submit" disabled={pending} className="btn-ghost w-full justify-center disabled:opacity-60">
        <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.6 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.68 3.7 14.55 2.75 12 2.75 6.89 2.75 2.75 6.89 2.75 12S6.89 21.25 12 21.25c5.34 0 8.88-3.75 8.88-9.04 0-.6-.07-1.06-.15-1.51z" />
        </svg>
        {pending ? "Opening Google…" : "Continue with Google"}
      </button>
      <FormNotice>{state.status === "error" ? state.message : null}</FormNotice>
    </form>
  );
}
