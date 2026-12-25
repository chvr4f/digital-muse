"use client";

import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { removeArtworkAudio, setArtworkAudio, updateArtwork } from "@/app/studio/actions";
import type { StudioArtwork } from "@/app/studio/types";
import { CURRENCIES, type Currency } from "@/lib/money";
import { TRANSCRIPT_MAX } from "@/lib/limits";
import type { PlanSlug } from "@/lib/plans";
import { readSize, sizeText, type Units } from "@/lib/units";
import { uploadObject } from "@/lib/upload";
import { useUnsaved } from "@/lib/useUnsaved";
import { FormNotice } from "@/components/auth/fields";
import LabelSuggest, { SUGGEST_PRIVACY, type SuggestField } from "@/components/ai/LabelSuggest";
import { CloseButton } from "@/components/ui/Dialog";
import Icon from "@/components/ui/Icon";
import AudioPanel, { type AudioChange } from "./AudioPanel";
import { Switch, Thumb, fieldLabel, inputClass, textButton } from "./ui";

const asText = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** "12,5" or "12.5" → 12.5; blank → null; anything else → NaN (the server explains). */
function toNumber(raw: string) {
  const v = raw.trim().replace(",", ".");
  return v === "" ? null : Number(v);
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-note text-ember">
      {message}
    </p>
  ) : null;
}

/** Where the form turns to something else. */
function Heading({ children }: { children: string }) {
  return <h3 className="-mb-1 border-t border-bone/10 pt-6 font-display text-[1.375rem] leading-tight text-bone">{children}</h3>;
}

/** Every field of one artwork, in the edit drawer. */
export default function ArtworkForm({
  artwork,
  userId,
  plan,
  allTags,
  ai,
  currency,
  units,
  onDirty,
  onClose,
  onSaved,
  onDelete,
}: {
  artwork: StudioArtwork;
  userId: string;
  plan: PlanSlug;
  allTags: string[];
  ai: boolean;
  /** How the museum writes prices and sizes. */
  currency: Currency;
  units: Units;
  /** Says whether the form holds changes nobody has saved. */
  onDirty: (dirty: boolean) => void;
  onClose: () => void;
  /** Saved; `whole` is false when the recording didn't make it and the form stays open. */
  onSaved: (artwork: StudioArtwork, whole: boolean) => void;
  onDelete: () => void;
}) {
  const uid = useId();
  const start = {
    title: asText(artwork.title),
    year: asText(artwork.year),
    medium: asText(artwork.medium),
    width_cm: sizeText(artwork.width_cm, units),
    height_cm: sizeText(artwork.height_cm, units),
    story: asText(artwork.story),
    transcript: asText(artwork.transcript),
    price: asText(artwork.price),
  };
  const [draft, setDraft] = useState(start);
  const [tags, setTags] = useState<string[]>(artwork.tags);
  const [tagInput, setTagInput] = useState("");
  const [palette, setPalette] = useState<string[]>(artwork.palette);
  const [forSale, setForSale] = useState(artwork.for_sale);
  const [sold, setSold] = useState(artwork.sold_at !== null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** What Save does with the audio guide, and how much of it has gone up. */
  const [audio, setAudio] = useState<AudioChange | null>(null);
  const [sent, setSent] = useState<number | null>(null);

  const changed =
    (Object.keys(start) as (keyof typeof start)[]).some((key) => draft[key] !== start[key]) ||
    tagInput.trim() !== "" ||
    tags.join() !== artwork.tags.join() ||
    palette.join() !== artwork.palette.join() ||
    forSale !== artwork.for_sale ||
    sold !== (artwork.sold_at !== null) ||
    audio !== null;
  useUnsaved(changed && !saving);
  useEffect(() => {
    onDirty(changed);
    return () => onDirty(false);
  });

  // a recording that wasn't kept is let go of
  const localUrl = audio?.kind === "new" ? audio.url : null;
  useEffect(() => {
    if (localUrl) return () => URL.revokeObjectURL(localUrl);
  }, [localUrl]);

  /** Sends the audio guide's change up; the piece as it then is, or what went wrong. */
  const saveAudio = async (change: AudioChange) => {
    if (change.kind === "remove") return removeArtworkAudio(artwork.id);
    const file = crypto.randomUUID();
    const total = change.blob.size;
    setSent(0);
    await uploadObject(`${userId}/${file}.${change.ext}`, change.blob, (n) => setSent(Math.min(1, n / total)), undefined, "audio");
    return setArtworkAudio({ id: artwork.id, file, ext: change.ext, seconds: change.seconds });
  };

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
      width_cm: readSize(draft.width_cm, artwork.width_cm, units),
      height_cm: readSize(draft.height_cm, artwork.height_cm, units),
      story: draft.story,
      transcript: draft.transcript,
      tags: finalTags,
      palette,
      price: toNumber(draft.price),
      for_sale: forSale,
      sold,
    })
      .catch(() => ({ ok: false as const, error: "Couldn't reach the studio. Check your connection and try again." }));
    if (!result.ok) {
      setSaving(false);
      if ("fields" in result && result.fields) setErrors(result.fields);
      setFormError(result.error);
      return;
    }
    if (!audio) {
      setSaving(false);
      onSaved(result.artwork, true);
      return;
    }
    // the words are in; now the voice
    const voice = await saveAudio(audio).catch(() => ({ ok: false as const, error: "The upload didn't finish." }));
    setSaving(false);
    setSent(null);
    if (voice.ok) {
      setAudio(null);
      onSaved(voice.artwork, true);
      return;
    }
    onSaved(result.artwork, false);
    setFormError(`Everything is saved except the recording. ${voice.error} Save again to retry.`);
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
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c] py-3 pl-5 pr-3 md:pl-8 md:pr-5">
        <h2 className="min-w-0 truncate font-display text-[1.625rem] leading-tight text-bone">{artwork.title || "Untitled"}</h2>
        <CloseButton onClick={onClose} />
      </div>

      <div className="flex flex-1 flex-col gap-7 px-5 py-6 md:px-8">
        <div className="flex justify-center rounded-md bg-charcoal p-5">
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
            <p className="text-note text-stone">{SUGGEST_PRIVACY} What you use goes into the form; Save keeps it.</p>
          </div>
        ) : null}

        {input("title", "Title", { placeholder: "Untitled", maxLength: 200 })}
        <div className="grid grid-cols-[6.5rem_1fr] gap-4">
          {input("year", "Year", { placeholder: "2024", inputMode: "numeric", maxLength: 4 })}
          {input("medium", "Medium", { placeholder: "Oil on linen", maxLength: 120 })}
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-4">
            {input("width_cm", `Width (${units})`, { placeholder: units === "in" ? "31.5" : "80", inputMode: "decimal" })}
            {input("height_cm", `Height (${units})`, { placeholder: units === "in" ? "23.6" : "60", inputMode: "decimal" })}
          </div>
          <p className="text-note text-ash">Add the size and the piece hangs at its real scale, and visitors can see it on their own wall.</p>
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
            <span className="ml-auto text-note text-stone">{draft.story.length} / 5000</span>
          </div>
        </div>

        <Heading>Audio guide</Heading>
        <AudioPanel
          title={draft.title || "Untitled"}
          saved={artwork.audio_url && artwork.audio_seconds ? { url: artwork.audio_url, seconds: artwork.audio_seconds } : null}
          change={audio}
          onChange={setAudio}
        />
        {audio?.kind === "new" || (artwork.audio_url && audio?.kind !== "remove") || draft.transcript ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor={`${uid}-transcript`} className={fieldLabel}>
                Transcript
              </label>
              {!draft.transcript.trim() && draft.story.trim() ? (
                <button type="button" onClick={() => set("transcript")(draft.story)} className={textButton}>
                  Start from the story
                </button>
              ) : null}
            </div>
            <textarea
              id={`${uid}-transcript`}
              value={draft.transcript}
              onChange={(e) => set("transcript")(e.target.value)}
              rows={4}
              maxLength={TRANSCRIPT_MAX}
              placeholder="What you say in the recording."
              aria-invalid={errors.transcript ? true : undefined}
              aria-describedby={`${uid}-transcript-hint`}
              className={`${inputClass} resize-y leading-relaxed`}
            />
            <p id={`${uid}-transcript-hint`} className="text-note text-ash">
              For visitors who can&apos;t hear it, or would rather read.
            </p>
            <FieldError id={`${uid}-transcript-error`} message={errors.transcript} />
          </div>
        ) : null}

        <Heading>For finding and hanging it</Heading>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${uid}-tags`} className={fieldLabel}>
            Tags
          </label>
          <div className="field flex flex-wrap items-center gap-2 focus-within:border-gilt">
            {tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-bone/10 py-0.5 pl-3 pr-1 text-note text-bone">
                {tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`Remove tag ${tag}`}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ash hover:bg-bone/10 hover:text-ember"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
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
              className="min-w-32 flex-1 bg-transparent text-bone placeholder:text-[#7d786f] focus:outline-none"
            />
            <datalist id={`${uid}-tag-list`}>
              {allTags.filter((t) => !tags.includes(t)).map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>
          <p className="text-note text-stone">Press Enter or a comma after each tag.</p>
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
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ledge text-ash opacity-0 transition-opacity hover:text-ember focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <Icon name="close" className="h-3 w-3" />
                </button>
              </span>
            ))}
            {palette.length < 8 ? (
              <button
                type="button"
                onClick={() => setPalette((prev) => [...prev, "#c69a68"])}
                aria-label="Add a colour"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-bone/25 text-ash hover:border-gilt hover:text-gilt"
              >
                <Icon name="plus" className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <FieldError id={`${uid}-palette-error`} message={errors.palette} />
        </div>

        <Heading>Selling it</Heading>
        <div className="flex flex-col gap-6">
          <Switch
            checked={forSale}
            onClick={() => setForSale((v) => !v)}
            label="For sale"
            hint={
              plan === "patron"
                ? "Visitors see its price and can write to you about it."
                : "Marked for sale now. Visitors see its price and can write to you about it once you're on Patron."
            }
          />
          {input("price", `Price (${CURRENCIES.find((c) => c.code === currency)?.name ?? currency})`, { placeholder: "1200", inputMode: "decimal" })}
          <Switch
            checked={sold}
            onClick={() => setSold((v) => !v)}
            label="Sold"
            hint="A red dot hangs beside it. The price is taken down and it can't be enquired about."
          />
        </div>
      </div>

      <div className="sticky bottom-0 flex flex-col gap-4 border-t border-bone/10 bg-[#0e0d0c] px-5 py-4 md:px-8">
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
              {sent !== null ? `Sending ${Math.round(sent * 100)}%` : saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
