"use client";

import { useState, type FormEvent } from "react";
import { saveMuseumName } from "@/app/onboarding/actions";
import { isPlaceholderName, PLACEHOLDER_MESSAGE } from "@/lib/museumName";
import { museumDomain, slugify } from "@/lib/slug";
import { FormNotice } from "@/components/auth/fields";
import { StepActions, StepHeader } from "./ui";
import { cleanSlugInput, useSlugCheck, type SlugStatus } from "./useSlugCheck";
import type { StepProps } from "./Wizard";

type Status = SlugStatus;

export default function StepName({ museum, setMuseum, go, data }: StepProps) {
  const [name, setName] = useState(museum?.name ?? "");
  const [slug, setSlug] = useState(museum?.slug ?? "");
  // the address follows the name until it's edited by hand
  const [slugEdited, setSlugEdited] = useState(Boolean(museum));
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const check = useSlugCheck(slug, museum?.slug);

  const conflict = fieldError?.field === "slug";
  const status: Status = conflict ? "taken" : check.status;
  const message = conflict ? fieldError.message : check.message;

  const onName = (value: string) => {
    setName(value);
    setFieldError(null);
    if (!slugEdited) setSlug(slugify(value));
  };

  const onSlug = (value: string) => {
    setSlugEdited(true);
    setFieldError(null);
    setSlug(cleanSlugInput(value));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || isPlaceholderName(name)) {
      setFieldError({ field: "name", message: name.trim() ? PLACEHOLDER_MESSAGE : "Give your museum a name." });
      return;
    }
    setSaving(true);
    const result = await saveMuseumName({ name, slug }).finally(() => setSaving(false));
    if (!result.ok) {
      if (result.field) setFieldError({ field: result.field, message: result.error });
      else setError(result.error);
      return;
    }
    setMuseum(result.museum);
    await go(2, { saved: true });
  };

  const tone =
    status === "available" ? "text-gilt" : status === "taken" || status === "invalid" || status === "error" ? "text-ember" : "text-bone/45";
  const statusText =
    status === "checking"
      ? "Checking the address…"
      : status === "available"
        ? "This address is yours."
        : status === "idle"
          ? "Letters, numbers and hyphens."
          : message;
  const blocked = saving || status === "checking" || status === "taken" || status === "invalid" || !slug;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col items-center">
      <StepHeader
        step={1}
        title={
          <>
            {data.firstName ? `${data.firstName}, what` : "What"} is your
            <br />
            <span className="italic">museum called?</span>
          </>
        }
        lede="The name sits over the door. You can change it later from your studio."
      />

      <div className="mt-12 flex w-full max-w-xl flex-col gap-10 text-left">
        <div className="flex flex-col gap-3">
          <label htmlFor="museum-name" className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">
            Museum name
          </label>
          <input
            id="museum-name"
            value={name}
            onChange={(e) => onName(e.target.value)}
            maxLength={80}
            autoComplete="off"
            autoFocus
            placeholder="Atelier Noir"
            aria-invalid={fieldError?.field === "name" || undefined}
            aria-describedby={fieldError?.field === "name" ? "museum-name-error" : undefined}
            className="font-display w-full rounded-none border-0 border-b border-bone/20 bg-transparent px-0 py-2 text-4xl font-light text-bone transition-colors placeholder:text-bone/20 hover:border-bone/35 focus:border-gilt focus:outline-none md:text-5xl"
          />
          {fieldError?.field === "name" ? (
            <p id="museum-name-error" className="text-xs font-light text-ember">
              {fieldError.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          <label htmlFor="museum-slug" className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">
            Its address
          </label>
          <div className="flex items-baseline border-b border-bone/20 transition-colors focus-within:border-gilt hover:border-bone/35">
            <input
              id="museum-slug"
              value={slug}
              onChange={(e) => onSlug(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="atelier-noir"
              aria-describedby="museum-slug-status"
              aria-invalid={status === "taken" || status === "invalid" || undefined}
              className="min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-2.5 text-[0.9375rem] font-light text-bone placeholder:text-bone/25 focus:outline-none"
            />
            <span className="shrink-0 pl-1 text-[0.9375rem] font-light text-bone/40">.muse.app</span>
          </div>
          <p id="museum-slug-status" aria-live="polite" className={`text-xs font-light ${tone}`}>
            {status === "available" && slug ? (
              <>
                <span className="text-bone/80">{museumDomain(slug)}</span> · {statusText}
              </>
            ) : (
              statusText
            )}
          </p>
        </div>
      </div>

      <StepActions note={error ? <div className="w-full max-w-md"><FormNotice>{error}</FormNotice></div> : null}>
        <button type="submit" disabled={blocked} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Saving…" : "Continue"}
        </button>
      </StepActions>
    </form>
  );
}
