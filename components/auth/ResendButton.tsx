"use client";

import { useActionState } from "react";
import { resendConfirmation, type AuthState } from "@/app/auth/actions";

/** Sends the confirmation email again. */
export default function ResendButton({ email, next }: { email: string; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resendConfirmation, {});
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="email" value={email} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <button
        type="submit"
        disabled={pending || state.status === "resent"}
        className="nav-link text-[0.6875rem] uppercase tracking-[0.28em] text-gilt transition-colors duration-300 hover:text-bone disabled:text-bone/45"
      >
        {pending ? "Sending…" : state.status === "resent" ? "Sent again" : "Send the link again"}
      </button>
      <p aria-live="polite" className="text-xs font-light text-bone/50">
        {state.status === "resent"
          ? "A fresh link is on its way."
          : state.status === "error"
            ? <span className="text-ember">{state.message}</span>
            : null}
      </p>
    </form>
  );
}
