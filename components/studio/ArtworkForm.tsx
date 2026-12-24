"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { updateArtwork } from "@/app/studio/actions";
import type { StudioArtwork } from "@/app/studio/types";
import type { PlanSlug } from "@/lib/plans";
import { FormNotice } from "@/components/auth/fields";
import LabelSuggest, { SUGGEST_PRIVACY, type SuggestField } from "@/components/ai/LabelSuggest";
import { CloseButton } from "@/components/ui/Dialog";
import { useRefreshNudge } from "./RefreshNudge";
import { Switch, Thumb, fieldLabel, inputClass, textButton } from "./ui";

const asText = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** "12,5" or "12.5" → 12.5; blank → null; anything else → NaN (the server explains). */
function toNumber(raw: string) {
  const v = raw.trim().replace(",", ".");
  return v === "" ? null : Number(v);
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-xs font-light text-ember">
      {message}
    </p>
  ) : null;
}

/** Every field of one artwork, in the edit drawer. */
export default function ArtworkForm({
  artwork,
  plan,
  allTags,
  ai,
  onClose,
  onSaved,
  onDelete,
}: {
  artwork: StudioArtwork;
  plan: PlanSlug;
  allTags: string[];
  ai: boolean;
  onClose: () => void;
  onSaved: (artwork: StudioArtwork) => void;
  onDelete: () => void;
}) {
  const uid = useId();
  const [draft, setDraft] = useState({
    title: asText(artwork.title),
    year: asText(artwork.year),
    medium: asText(artwork.medium),
    width_cm: asText(artwork.width_cm),
    height_cm: asText(artwork.height_cm),
    story: asText(artwork.story),
    price: asText(artwork.price),
  });
  const [tags, setTags] = useState<string[]>(artwork.tags);
  const [tagInput, setTagInput] = useState("");
  const [palette, setPalette] = useState<string[]>(artwork.palette);
  const [forSale, setForSale] = useState(artwork.for_sale);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const afterSave = useRefreshNudge();
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const addTag = (raw: string) => {
    const tag = raw.trim().toLowerCase().replace(/,+$/, "");
    if (!tag) return;
    setTags((prev) => (prev.includes(tag) || prev.length >= 30 ? prev : [...prev, tag]));
    setTagInput("");
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === "Backspace" && tagInput === "" && tags.length) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    // a tag still in the box counts
    const finalTags = tagInput.trim() ? [...new Set([...tags, tagInput.trim().toLowerCase()])] : tags;
    const year = draft.year.trim() === "" ? null : Number(draft.year);
    setSaving(true);
    const result = await updateArtwork({
      id: artwork.id,
      title: draft.title,
      year,
      medium: draft.medium,
      width_cm: toNumber(draft.width_cm),
      height_cm: toNumber(draft.height_cm),
      story: draft.story,
      tags: finalTags,
      palette,
      price: toNumber(draft.price),
      for_sale: forSale,
    }).finally(() => setSaving(false));
    if (result.ok) {
      afterSave();
      onSaved(result.artwork);
      return;
    }
    if ("fields" in result && result.fields) setErrors(result.fields);
    setFormError(result.error);
  };

  const input = (key: keyof typeof draft, label: string, extra: Record<string, unknown> = {}) => {
    const id = `${uid}-${key}`;
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className={fieldLabel}>
          {label}
        </label>
        <input
          id={id}
          value={draft[key]}
          onChange={(e) => set(key)(e.target.value)}
          aria-invalid={errors[key] ? true : undefined}
          aria-describedby={errors[key] ? `${id}-error` : undefined}
          className={inputClass}
          {...extra}
        />
        <FieldError id={`${id}-error`} message={errors[key]} />
      </div>
    );
  };

  const aspect = (artwork.image_width ?? 4) / (artwork.image_height ?? 3);

  // a suggestion goes into the form; Save stores it with everything else
  const takeSuggestion = (field: SuggestField, value: string | string[]) => {
    if (field === "tags") {
      setTags((prev) => [...new Set([...prev, ...(value as string[])])].slice(0, 30));
    } else {
      set(field)(value as string);
    }
    return null;
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
        <div className="flex min-w-0 flex-col">
          <p className="museum-label">Edit piece</p>
          <h2 className="truncate font-display text-2xl font-light text-bone">{artwork.title || "Untitled"}</h2>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div className="flex flex-1 flex-col gap-8 px-6 py-8 md:px-8">
        <div className="flex justify-center rounded-sm bg-charcoal p-4">
          <Thumb
            src={artwork.image_url}
            alt={artwork.title ?? "Untitled"}
            className="max-h-[38vh] w-auto rounded-[2px] object-contain shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)]"
            style={{ aspectRatio: aspect }}
          />
        </div>

        {ai ? (
          <div className="flex flex-col gap-1.5">
            <LabelSuggest artworkId={artwork.id} pieceName={artwork.title || "this piece"} onUse={takeSuggestion} />
            <p className="text-[0.75rem] font-light text-bone/35">{SUGGEST_PRIVACY} What you use goes into the form; Save keeps it.</p>
          </div>
        ) : null}

        {input("title", "Title", { placeholder: "Untitled", maxLength: 200 })}
        <div className="grid grid-cols-[6rem_1fr] gap-6">
          {input("year", "Year", { placeholder: "2024", inputMode: "numeric", maxLength: 4 })}
          {input("medium", "Medium", { placeholder: "Oil on linen", maxLength: 120 })}
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-6">
            {input("width_cm", "Width (cm)", { placeholder: "80", inputMode: "decimal" })}
            {input("height_cm", "Height (cm)", { placeholder: "60", inputMode: "decimal" })}
          </div>
          <p className="text-xs font-light text-bone/55">Add the size and the piece hangs at its real scale.</p>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${uid}-story`} className={fieldLabel}>
            Story
          </label>
          <textarea
            id={`${uid}-story`}
            value={draft.story}
            onChange={(e) => set("story")(e.target.value)}
            rows={5}
            maxLength={5000}
            placeholder="What visitors read beside it: where it came from, what it's about."
            aria-invalid={errors.story ? true : undefined}
            className={`${inputClass} resize-y leading-relaxed`}
          />
          <div className="flex justify-between">
            <FieldError id={`${uid}-story-error`} message={errors.story} />
            <span className="ml-auto text-[0.75rem] text-bone/30">{draft.story.length} / 5000</span>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <label htmlFor={`${uid}-tags`} className={fieldLabel}>
            Tags
          </label>
          <div className="flex flex-wrap items-center gap-2 border-b border-bone/20 pb-2 focus-within:border-gilt">
            {tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1.5 rounded-full border border-bone/20 py-1 pl-3 pr-1.5 text-xs font-light text-bone/80">
                {tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`Remove tag ${tag}`}
                  className="flex h-4 w-4 items-center justify-center rounded-full text-bone/50 hover:text-ember"
                >
                  ×
                </button>
              </span>
            ))}
            <input
              id={`${uid}-tags`}
              value={tagInput}
              onChange={(e) => (e.target.value.endsWith(",") ? addTag(e.target.value) : setTagInput(e.target.value))}
              onKeyDown={onTagKey}
              onBlur={() => addTag(tagInput)}
              list={`${uid}-tag-list`}
              placeholder={tags.length ? "Add another" : "landscape, blue, 2024…"}
              maxLength={40}
              className="min-w-32 flex-1 bg-transparent py-1 text-[0.9375rem] font-light text-bone placeholder:text-bone/25 focus:outline-none"
            />
            <datalist id={`${uid}-tag-list`}>
              {allTags.filter((t) => !tags.includes(t)).map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
          <p className="text-[0.75rem] font-light text-bone/40">Press Enter or a comma after each tag.</p>
          <FieldError id={`${uid}-tags-error`} message={errors.tags ?? Object.entries(errors).find(([k]) => k.startsWith("tags."))?.[1]} />
        </div>

        <div className="flex flex-col gap-3">
          <span className={fieldLabel}>Palette</span>
          <div className="flex flex-wrap items-center gap-3">
            {palette.map((color, i) => (
              <span key={i} className="group relative">
                <label className="block h-10 w-10 cursor-pointer overflow-hidden rounded-full border border-bone/20" style={{ background: color }}>
                  <span className="sr-only">Colour {i + 1}</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setPalette((prev) => prev.map((c, j) => (j === i ? e.target.value.toLowerCase() : c)))}
                    className="h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPalette((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={`Remove colour ${i + 1}`}
                  className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-bone/30 bg-ink text-[0.75rem] text-bone/70 opacity-0 transition-opacity hover:text-ember focus-visible:opacity-100 group-hover:opacity-100"
                >
                  ×
                </button>
              </span>
            ))}
            {palette.length < 8 ? (
              <button
                type="button"
                onClick={() => setPalette((prev) => [...prev, "#bd9160"])}
                aria-label="Add a colour"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-bone/25 text-bone/50 hover:border-gilt hover:text-gilt"
              >
                +
              </button>
            ) : null}
          </div>
          <FieldError id={`${uid}-palette-error`} message={errors.palette} />
        </div>

        <div className="flex flex-col gap-5 rounded-sm border border-bone/10 p-5">
          <Switch
            checked={forSale}
            onClick={() => setForSale((v) => !v)}
            label="For sale"
            hint={
              plan === "patron"
                ? "Visitors see its price and an Enquire link that writes to you."
                : "Marked for sale now. Visitors see its price and an Enquire link once you're on Patron."
            }
          />
          {input("price", "Price (US dollars)", { placeholder: "1200", inputMode: "decimal" })}
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-4 border-t border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
        {formError ? <FormNotice>{formError}</FormNotice> : null}
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onDelete} className={`${textButton} text-ember hover:text-ember/70`}>
            Delete piece
          </button>
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="btn-ghost btn-compact">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary btn-compact disabled:opacity-60">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
