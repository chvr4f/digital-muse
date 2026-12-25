"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { changeEmail, changeName, changePassword, deleteAccount } from "@/app/account/actions";
import { requestPasswordReset } from "@/app/auth/actions";
import { Field, FormNotice } from "@/components/auth/fields";
import { Panel, SectionTitle, textButton } from "@/components/studio/ui";
import Dialog from "@/components/ui/Dialog";

type Sheet = "name" | "email" | "password" | "delete";
type Outcome = { ok: boolean; error?: string; fields?: Record<string, string> } | null;

const LOST = "Something went wrong on the way. Check your connection and try again.";

function Row({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-bone/10 py-5 first:border-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-[0.75rem] uppercase tracking-[0.35em] text-bone/45">{label}</span>
        <span className="break-words text-sm font-light leading-relaxed text-bone/80">{children}</span>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-5">{action}</div> : null}
    </div>
  );
}

/**
 * The account itself, for artists (in the Studio's settings) and collectors (on /me): how
 * they sign in, a copy of everything they've put in, and closing the account.
 */
export default function AccountPanel({
  email,
  hasPassword,
  name,
  artist,
  move,
  children,
}: {
  email: string;
  /** Signs in with a password, not only with Google. */
  hasPassword: boolean;
  /** Collectors change their name here; artists have the whole profile above. */
  name?: string | null;
  artist: boolean;
  /** Back from one of the two links that move the account to a new address. */
  move?: "half" | "done";
  children?: ReactNode;
}) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string>();
  const [shownName, setShownName] = useState(name ?? null);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(
    move === "done"
      ? { text: `Done: you now sign in as ${email}.`, tone: "info" }
      : move === "half"
        ? { text: "One address confirmed. Open the link we sent to the other one to finish.", tone: "info" }
        : null,
  );

  const open = (which: Sheet) => {
    setErrors({});
    setProblem(undefined);
    setNotice(null);
    setSheet(which);
  };
  const close = () => {
    if (!busy) setSheet(null);
  };

  /** Runs a step and shows what came of it: errors stay in the dialog, success closes it. */
  const run = async (step: () => Promise<Outcome>, done?: string) => {
    setBusy(true);
    setErrors({});
    setProblem(undefined);
    const result = await step().catch(() => null);
    setBusy(false);
    if (result?.ok) {
      setSheet(null);
      if (done) setNotice({ text: done, tone: "info" });
      return true;
    }
    setErrors(result?.fields ?? {});
    setProblem(result?.fields && Object.keys(result.fields).length ? undefined : (result?.error ?? LOST));
    return false;
  };

  const values = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
  };

  const sendLink = async () => {
    setBusy(true);
    const data = new FormData();
    data.set("email", email);
    const state = await requestPasswordReset({}, data).catch(() => null);
    setBusy(false);
    setNotice(
      state?.status === "check-email"
        ? { text: `We've sent a link to ${email}. It works once, for an hour.`, tone: "info" }
        : { text: state?.message ?? LOST, tone: "error" },
    );
  };

  const buttons = (label: string, working: string) => (
    <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
      <button type="button" onClick={close} disabled={busy} className="btn-ghost btn-compact">
        Cancel
      </button>
      <button type="submit" disabled={busy} className="btn-primary btn-compact disabled:opacity-60">
        {busy ? working : label}
      </button>
    </div>
  );

  return (
    <Panel id="account">
      <SectionTitle>Account</SectionTitle>
      <div className="mb-6 empty:mb-0">{notice ? <FormNotice tone={notice.tone}>{notice.text}</FormNotice> : null}</div>

      <div className="flex flex-col">
        {!artist ? (
          <Row
            label="Name"
            action={
              <button type="button" onClick={() => open("name")} className={textButton} aria-label="Change your name">
                Change
              </button>
            }
          >
            {shownName ?? "No name yet. Artists see “A visitor” when you sign their guestbook."}
          </Row>
        ) : null}
        <Row
          label="Signed in as"
          action={
            hasPassword ? (
              <button type="button" onClick={() => open("email")} className={textButton} aria-label="Change your email address">
                Change
              </button>
            ) : null
          }
        >
          {email}
          {hasPassword ? null : <span className="block text-xs text-bone/50">With your Google account.</span>}
        </Row>
        <Row
          label="Password"
          action={
            hasPassword ? (
              <button type="button" onClick={() => open("password")} className={textButton} aria-label="Change your password">
                Change
              </button>
            ) : (
              <button type="button" onClick={sendLink} disabled={busy} className={textButton}>
                {busy ? "Sending…" : "Email me a link"}
              </button>
            )
          }
        >
          {hasPassword ? "Changing it signs out your other devices." : "Add one if you'd like to sign in without Google too."}
        </Row>
        <Row
          label="Your data"
          action={
            // a plain link: the browser saves the file as it arrives
            <a href="/account/export" download className={textButton}>
              Download
            </a>
          }
        >
          {artist
            ? "Everything you've put into Muse in one file: your pictures, their labels, your rooms and your guestbook."
            : "What you admired, whom you follow and what you wrote, in one file."}
        </Row>
        <Row
          label="Close your account"
          action={
            <button type="button" onClick={() => open("delete")} className={`${textButton} text-ember hover:text-bone`}>
              Close account
            </button>
          }
        >
          {artist ? "Takes down your museum and deletes your pieces, for good." : "Removes your account and everything you wrote, for good."}
        </Row>
        {children}
      </div>

      <Dialog open={sheet === "name"} onClose={close} title="Change your name">
        <form
          noValidate
          onSubmit={(e) => {
            const { name: typed } = values(e);
            void run(async () => {
              const result = await changeName({ name: typed });
              if (result.ok) setShownName(result.name);
              return result;
            }, "Name saved.");
          }}
          className="flex flex-col gap-7 p-7 md:p-9"
        >
          <h2 className="font-display text-3xl font-light text-bone">Your name</h2>
          <Field
            label="Name"
            name="name"
            autoComplete="name"
            maxLength={80}
            defaultValue={shownName ?? ""}
            hint="Shown beside what you write in guestbooks."
            error={errors.name}
          />
          <FormNotice>{problem}</FormNotice>
          {buttons("Save name", "Saving…")}
        </form>
      </Dialog>

      <Dialog open={sheet === "email"} onClose={close} title="Change your email address">
        <form
          noValidate
          onSubmit={(e) => {
            const typed = values(e);
            void run(
              () => changeEmail(typed),
              `Almost there: we've sent a link to ${email} and one to ${typed.email.trim().toLowerCase()}. Open both, and you'll sign in with the new address.`,
            );
          }}
          className="flex flex-col gap-7 p-7 md:p-9"
        >
          <h2 className="font-display text-3xl font-light text-bone">A new address</h2>
          <p className="text-sm font-light leading-relaxed text-bone/60">
            We&apos;ll send a link to your old address and one to the new one. Nothing changes until you&apos;ve opened both.
          </p>
          <Field label="New email" name="email" type="email" autoComplete="email" inputMode="email" error={errors.email} />
          <Field label="Current password" name="current" type="password" autoComplete="current-password" error={errors.current} />
          <FormNotice>{problem}</FormNotice>
          {buttons("Send the links", "Sending…")}
        </form>
      </Dialog>

      <Dialog open={sheet === "password"} onClose={close} title="Change your password">
        <form
          noValidate
          onSubmit={(e) => {
            const typed = values(e);
            void run(() => changePassword(typed), "Password changed. Your other devices have been signed out.");
          }}
          className="flex flex-col gap-7 p-7 md:p-9"
        >
          <h2 className="font-display text-3xl font-light text-bone">A new password</h2>
          <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
          <Field label="Current password" name="current" type="password" autoComplete="current-password" error={errors.current} />
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={errors.password}
          />
          <Field label="Once more" name="confirm" type="password" autoComplete="new-password" error={errors.confirm} />
          <FormNotice>{problem}</FormNotice>
          <button
            type="button"
            onClick={() => {
              setSheet(null);
              void sendLink();
            }}
            className="self-start text-xs font-light text-bone/55 underline decoration-bone/20 underline-offset-4 transition-colors hover:text-gilt"
          >
            Forgotten it? Email me a link
          </button>
          {buttons("Change password", "Saving…")}
        </form>
      </Dialog>

      <Dialog open={sheet === "delete"} onClose={close} title="Close your account">
        <form
          noValidate
          onSubmit={(e) => {
            const typed = values(e);
            // on success the server sends the browser on to /login
            void run(() => deleteAccount(typed));
          }}
          className="flex flex-col gap-7 p-7 md:p-9"
        >
          <h2 className="font-display text-3xl font-light text-bone">Close your account?</h2>
          <div className="flex flex-col gap-3 text-sm font-light leading-relaxed text-bone/60">
            <p>
              {artist
                ? "Your museum closes at once. Your pieces, rooms, guestbook and followers are deleted, and nobody can bring them back, us included."
                : "Your admires, your follows and everything you wrote in guestbooks are deleted, and nobody can bring them back, us included."}
            </p>
            <p>
              Want a copy first?{" "}
              <a href="/account/export" download className="text-bone underline decoration-gilt/60 underline-offset-4 hover:text-gilt">
                Download your data
              </a>
              .
            </p>
          </div>
          <Field
            label="Your email address, to confirm"
            name="typed"
            type="email"
            autoComplete="off"
            spellCheck={false}
            placeholder={email}
            error={errors.typed}
          />
          {hasPassword ? (
            <Field label="Current password" name="current" type="password" autoComplete="current-password" error={errors.current} />
          ) : null}
          <FormNotice>{problem}</FormNotice>
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button type="button" onClick={close} disabled={busy} className="btn-ghost btn-compact">
              Keep my account
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn-compact inline-flex items-center rounded-full border border-ember/60 bg-ember/10 uppercase text-ember transition-colors hover:bg-ember/20 disabled:opacity-60"
            >
              {busy ? "Closing…" : "Close it for good"}
            </button>
          </div>
        </form>
      </Dialog>
    </Panel>
  );
}
