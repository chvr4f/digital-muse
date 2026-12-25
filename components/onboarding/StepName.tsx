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

/** The museum's front, with the name over the door as it's typed. */
function Doorway({ name }: { name: string }) {
  return (
    <div
      aria-hidden
      className="relative flex aspect-[16/10] w-full flex-col items-center overflow-hidden rounded-md bg-[radial-gradient(ellipse_60%_55%_at_50%_30%,rgb(255_224_176/0.2),transparent),linear-gradient(180deg,#1a1613,#2c251e_60%,#241e18)] max-lg:order-first max-lg:hidden"
    >
      <p
        className={`headline mt-[13%] max-w-[86%] break-words px-4 text-center transition-colors duration-500 [text-shadow:0_2px_0_rgb(0_0_0/0.45)] ${
          name ? "text-gilt-bright" : "text-bone/25"
        }`}
        style={{ fontSize: name.length > 34 ? "1.5rem" : name.length > 18 ? "2rem" : "2.75rem" }}
      >
        {name || "Atelier Noir"}
      </p>
      {/* the opening, and the light that falls out of it */}
      <div className="absolute bottom-[11%] h-[46%] w-[25%] border-x-[5px] border-t-[5px] border-[#5a4630] bg-[linear-gradient(180deg,#f0d9ae,#a77c46)] shadow-[0_0_60px_8px_rgb(255_214_150/0.18)]" />
      <div className="absolute inset-x-0 bottom-0 h-[11%] border-t border-black/50 bg-[radial-gradient(ellipse_30%_120%_at_50%_0,rgb(255_214_150/0.4),transparent),#12100e]" />
    </div>
  );
}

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
    status === "available" ? "text-gilt-bright" : status === "taken" || status === "invalid" || status === "error" ? "text-ember" : "text-stone";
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
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <StepHeader
        title={data.firstName ? `${data.firstName}, what is your museum called?` : "What is your museum called?"}
        lede="The name sits over the door. You can change it later from your studio."
      />

      <div className="my-10 grid flex-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
      <div className="flex w-full flex-col gap-7">
        <div className="flex flex-col gap-2">
          <label htmlFor="museum-name" className="text-ui font-medium text-bone">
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
            className="field font-display !text-[1.75rem] !leading-tight"
          />
          {fieldError?.field === "name" ? (
            <p id="museum-name-error" className="text-note text-ember">
              {fieldError.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="museum-slug" className="text-ui font-medium text-bone">
            Its address
          </label>
          <div className="field flex items-center !py-0 focus-within:border-gilt focus-within:shadow-[0_0_0_3px_rgba(198,154,104,0.22)]">
            <input
              id="museum-slug"
              value={slug}
              onChange={(e) => onSlug(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="atelier-noir"
              aria-describedby="museum-slug-status"
              aria-invalid={status === "taken" || status === "invalid" || undefined}
              className="min-w-0 flex-1 border-0 bg-transparent py-2.5 text-bone placeholder:text-stone focus:outline-none"
            />
            <span className="shrink-0 pl-1 text-ash">.muse.app</span>
          </div>
          <p id="museum-slug-status" aria-live="polite" className={`text-note ${tone}`}>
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
      <Doorway name={name.trim()} />
      </div>

      <StepActions note={error ? <FormNotice>{error}</FormNotice> : null}>
        <button type="submit" disabled={blocked} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? "Saving…" : "Continue"}
        </button>
      </StepActions>
    </form>
  );
}
