"use client";

import { useState } from "react";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import JoinForm from "./JoinForm";
import LoginForm from "./LoginForm";

const switchButton = "nav-link text-bone transition-colors hover:text-gilt";

/**
 * The members' entrance as a card over the museum, so visitors never leave the
 * room they're in. `next` is where signing in (or the confirmation email, or
 * Google) brings them back to, carrying what they were about to do.
 */
export default function SignInModal({
  open,
  onClose,
  next,
  reason,
}: {
  open: boolean;
  onClose: () => void;
  next: string;
  /** What they were doing, e.g. "Sign in to admire Forest City." */
  reason?: string;
}) {
  const [mode, setMode] = useState<"signin" | "join">("signin");
  const close = () => {
    setMode("signin");
    onClose();
  };
  const joining = mode === "join";

  return (
    <Dialog open={open} onClose={close} title={joining ? "Join as a collector" : "Sign in"}>
      <div className="flex flex-col gap-7 p-7 md:p-9">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <p className="museum-label">{joining ? "Collectors' entrance" : "Members' entrance"}</p>
            <h2 className="mt-3 font-display text-3xl font-light leading-snug text-bone">
              {joining ? "Join to keep what moves you." : "Welcome back."}
            </h2>
            {reason ? <p className="mt-3 text-sm font-light leading-relaxed text-bone/60">{reason}</p> : null}
          </div>
          <CloseButton onClick={close} />
        </div>
        {joining ? (
          <JoinForm
            next={next}
            footer={
              <p className="text-center text-[0.8125rem] font-light text-bone/55">
                Already a member?{" "}
                <button type="button" onClick={() => setMode("signin")} className={switchButton}>
                  Sign in
                </button>
              </p>
            }
          />
        ) : (
          <LoginForm
            next={next}
            footer={
              <p className="text-center text-[0.8125rem] font-light text-bone/55">
                New here?{" "}
                <button type="button" onClick={() => setMode("join")} className={switchButton}>
                  Create a free account
                </button>
              </p>
            }
          />
        )}
      </div>
    </Dialog>
  );
}
