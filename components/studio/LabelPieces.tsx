"use client";

import { useId, useState, type FormEvent } from "react";
import { labelArtwork } from "@/app/studio/actions";
import type { StudioArtwork } from "@/app/studio/types";
import { looksLikeFileName } from "@/lib/readiness";
import { titleFromFileName } from "@/lib/upload";
import LabelSuggest, { SUGGEST_PRIVACY, type SuggestField } from "@/components/ai/LabelSuggest";
import { FormNotice } from "@/components/auth/fields";
import { CloseButton } from "@/components/ui/Dialog";
import { useRefreshNudge } from "./RefreshNudge";
import { Thumb, fieldLabel, inputClass, textButton } from "./ui";

const asText = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** "12,5" or "12.5" → 12.5; blank → null; anything else → NaN (the server explains). */
function toNumber(raw: string) {
  const v = raw.trim().replace(",", ".");
  return v === "" ? null : Number(v);
}

/** A title that is still the file's name, made readable: "001-forest-city" → "Forest City". */
function startingTitle(title: string | null) {
  if (!title) return "";
  return looksLikeFileName(title) ? (titleFromFileName(title) ?? "") : title;
}

function LabelForm({
  piece,
  ai,
  last,
  onDone,
}: {
  piece: StudioArtwork;
  ai: boolean;
  last: boolean;
  /** The saved piece, or null when it was skipped. */
  onDone: (saved: StudioArtwork | null) => void;
}) {
  const uid = useId();
  const [draft, setDraft] = useState({
    title: startingTitle(piece.title),
    year: asText(piece.year),
    medium: asText(piece.medium),
    width_cm: asText(piece.width_cm),
    height_cm: asText(piece.height_cm),
  });
  const [tags, setTags] = useState(piece.tags);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const afterSave = useRefreshNudge();
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const name = draft.title.trim() || "this piece";

  const takeSuggestion = (field: SuggestField, value: string | string[]) => {
    if (field === "tags") setTags((prev) => [...new Set([...prev, ...(value as string[])])].slice(0, 30));
    else set(field)(value as string);
    return null;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setSaving(true);
    const result = await labelArtwork({
      id: piece.id,
      title: draft.title,
      year: draft.year.trim() === "" ? null : Number(draft.year),
      medium: draft.medium,
      width_cm: toNumber(draft.width_cm),
      height_cm: toNumber(draft.height_cm),
      tags,
    }).finally(() => setSaving(false));
    if (result.ok) {
      afterSave();
      return onDone(result.artwork);
    }
    if ("fields" in result && result.fields) setErrors(result.fields);
    setFormError(result.error);
  };

  const field = (key: keyof typeof draft, label: string, extra: Record<string, unknown> = {}) => {
    const id = `${uid}-${key}`;
    return (
      <div className="flex min-w-0 flex-col gap-2">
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
        {errors[key] ? (
          <p id={`${id}-error`} className="text-xs font-light text-ember">
            {errors[key]}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-7 px-6 py-7 md:px-8">
        <div className="flex justify-center rounded-sm bg-charcoal p-4">
          <Thumb
            src={piece.thumb_url ?? piece.image_url}
            alt={draft.title.trim() || "The piece to label"}
            className="max-h-[28vh] w-auto rounded-[2px] object-contain shadow-[0_12px_30px_-10px_rgba(0,0,0,0.8)]"
            style={{ aspectRatio: (piece.image_width ?? 4) / (piece.image_height ?? 3) }}
          />
        </div>

        {ai ? (
          <div className="flex flex-col gap-1.5">
            <LabelSuggest artworkId={piece.id} pieceName={name} onUse={takeSuggestion} />
            <p className="text-xs font-light text-bone/45">{SUGGEST_PRIVACY} What you use goes into the form.</p>
          </div>
        ) : null}

        {field("title", "Title", { placeholder: "Untitled", maxLength: 200, autoFocus: !ai })}
        <div className="grid grid-cols-[6rem_1fr] gap-6">
          {field("year", "Year", { placeholder: "2024", inputMode: "numeric", maxLength: 4 })}
          {field("medium", "Medium", { placeholder: "Oil on linen", maxLength: 120 })}
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-6">
            {field("width_cm", "Width (cm)", { placeholder: "80", inputMode: "decimal" })}
            {field("height_cm", "Height (cm)", { placeholder: "60", inputMode: "decimal" })}
          </div>
          <p className="text-xs font-light text-bone/55">Add the size and the piece hangs at its real scale.</p>
        </div>
        {tags.length ? (
          <p className="text-xs font-light text-bone/55">
            <span className={`${fieldLabel} mr-3`}>Tags</span>
            {tags.join(", ")}
          </p>
        ) : null}
      </div>

      <div className="sticky bottom-0 flex flex-col gap-4 border-t border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
        {formError ? <FormNotice>{formError}</FormNotice> : null}
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => onDone(null)} disabled={saving} className={`${textButton} text-bone/60`}>
            {last ? "Skip" : "Skip this one"}
          </button>
          <button type="submit" disabled={saving} className="btn-primary btn-compact disabled:opacity-60">
            {saving ? "Saving…" : last ? "Save" : "Save and next"}
          </button>
        </div>
      </div>
    </form>
  );
}

/**
 * The quick step after an upload (and from the checklist): one piece at a time,
 * its title, year, medium and size, with the title helper's suggestions offered.
 * Everything else about a piece stays in its full editor.
 */
export default function LabelPieces({
  pieces,
  ai,
  onSaved,
  onClose,
}: {
  pieces: StudioArtwork[];
  ai: boolean;
  onSaved: (artwork: StudioArtwork) => void;
  /** How many were saved. */
  onClose: (saved: number) => void;
}) {
  const [at, setAt] = useState(0);
  const [saved, setSaved] = useState(0);
  const piece = pieces[at];
  if (!piece) return null;

  const done = (artwork: StudioArtwork | null) => {
    const count = saved + (artwork ? 1 : 0);
    if (artwork) {
      onSaved(artwork);
      setSaved(count);
    }
    if (at + 1 < pieces.length) setAt(at + 1);
    else onClose(count);
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="museum-label">
            Label your pieces
            {pieces.length > 1 ? (
              <span className="text-bone/55 lining-nums">
                {" "}
                · {at + 1} of {pieces.length}
              </span>
            ) : null}
          </p>
          <h2 className="font-display text-2xl font-light text-bone">What visitors read beside it</h2>
        </div>
        <CloseButton onClick={() => onClose(saved)} label="Close: label the rest later" />
      </div>
      <LabelForm key={piece.id} piece={piece} ai={ai} last={at === pieces.length - 1} onDone={done} />
    </div>
  );
}
