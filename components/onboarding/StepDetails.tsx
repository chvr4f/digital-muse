"use client";

import { useState, useSyncExternalStore } from "react";
import { updateArtworkDetails } from "@/app/onboarding/actions";
import type { ArtworkItem } from "@/app/onboarding/types";
import LabelSuggest, { SUGGEST_PRIVACY, type SuggestField } from "@/components/ai/LabelSuggest";
import { StepActions, StepHeader, Thumb } from "./ui";
import type { StepProps } from "./Wizard";

type Field = "title" | "year" | "medium" | "width_cm" | "height_cm";

const asText = (v: string | number | null) => (v === null || v === undefined ? "" : String(v));

/** Turns what was typed into what the server expects; `undefined` means "can't be right". */
function parse(field: Field, raw: string): string | number | null | undefined {
  const value = raw.trim();
  if (field === "title" || field === "medium") return value;
  if (value === "") return null;
  const n = Number(value.replace(",", "."));
  if (!Number.isFinite(n)) return undefined;
  return field === "year" ? Math.trunc(n) : n;
}

const inputClass =
  "w-full min-w-0 rounded-none border-0 border-b border-bone/15 bg-transparent px-0 py-1.5 text-[0.875rem] font-light text-bone transition-colors placeholder:text-bone/25 hover:border-bone/30 focus:border-gilt focus:outline-none aria-[invalid=true]:border-ember/70";

/** One artwork's quick details; each field saves when you leave it. */
function DetailRow({ artwork, ai, onSaved }: { artwork: ArtworkItem; ai: boolean; onSaved: (a: ArtworkItem) => void }) {
  const [values, setValues] = useState<Record<Field, string>>({
    title: asText(artwork.title),
    year: asText(artwork.year),
    medium: asText(artwork.medium),
    width_cm: asText(artwork.width_cm),
    height_cm: asText(artwork.height_cm),
  });
  const [state, setState] = useState<{ status: "idle" | "saving" | "saved" | "error"; field?: Field; message?: string }>({
    status: "idle",
  });

  const save = async (field: Field) => {
    const parsed = parse(field, values[field]);
    const current = field === "title" || field === "medium" ? (artwork[field] ?? "") : artwork[field];
    if (parsed === current || (parsed === "" && current === "")) return;
    if (parsed === undefined) {
      setState({ status: "error", field, message: field === "year" ? "Use a year like 2024." : "Use a number of centimetres." });
      return;
    }
    setState({ status: "saving", field });
    const result = await updateArtworkDetails({ id: artwork.id, [field]: parsed });
    if (result.ok) {
      onSaved(result.artwork);
      setState({ status: "saved" });
    } else {
      setState({ status: "error", field, message: result.error });
    }
  };

  // a suggestion the member uses is saved straight away, like a field they typed
  const takeSuggestion = async (field: SuggestField, value: string | string[]) => {
    const update =
      field === "tags" ? { tags: [...new Set([...(artwork.tags ?? []), ...(value as string[])])] } : { [field]: value as string };
    const result = await updateArtworkDetails({ id: artwork.id, ...update });
    if (!result.ok) return result.error;
    if (field !== "tags") setValues((v) => ({ ...v, [field]: value as string }));
    onSaved(result.artwork);
    setState({ status: "idle" });
    return null;
  };

  const bind = (field: Field, label: string) => ({
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [field]: e.target.value })),
    onBlur: () => save(field),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") e.currentTarget.blur();
    },
    "aria-label": `${label} of ${artwork.title || "this piece"}`,
    "aria-invalid": (state.status === "error" && state.field === field) || undefined,
    className: inputClass,
  });

  return (
    <li className="grid grid-cols-[4.5rem_1fr] gap-x-5 gap-y-3 border-b border-bone/10 py-5 md:grid-cols-[4.5rem_2fr_0.7fr_1.4fr_1.5fr] md:items-center md:gap-x-6">
      <div className="row-span-4 aspect-square overflow-hidden rounded-sm bg-charcoal md:row-span-1">
        <Thumb src={artwork.thumb_url ?? artwork.image_url} alt="" className="h-full w-full object-cover" />
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/40 md:hidden">Title</span>
        <input {...bind("title", "Title")} placeholder="Untitled" maxLength={200} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/40 md:hidden">Year</span>
        <input {...bind("year", "Year")} placeholder="2024" inputMode="numeric" maxLength={4} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/40 md:hidden">Medium</span>
        <input {...bind("medium", "Medium")} placeholder="Oil on linen" maxLength={120} />
      </label>
      <div className="flex flex-col gap-1">
        <span className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/40 md:hidden">Size (cm)</span>
        <div className="flex items-end gap-2">
          <input {...bind("width_cm", "Width in centimetres")} placeholder="W" inputMode="decimal" />
          <span className="pb-1.5 text-xs text-bone/35">×</span>
          <input {...bind("height_cm", "Height in centimetres")} placeholder="H" inputMode="decimal" />
          <span className="pb-1.5 text-xs text-bone/35">cm</span>
        </div>
      </div>
      {artwork.tags?.length ? (
        <p className="col-start-2 text-[0.6875rem] font-light text-bone/45 md:col-span-4">
          <span className="sr-only">Tags: </span>
          {artwork.tags.join(" · ")}
        </p>
      ) : null}
      {ai ? (
        <LabelSuggest
          artworkId={artwork.id}
          pieceName={artwork.title || "this piece"}
          onUse={takeSuggestion}
          compact
          className="col-start-2 md:col-span-4"
        />
      ) : null}
      <p
        aria-live="polite"
        className={`col-start-2 min-h-4 text-[0.6875rem] font-light md:col-span-4 ${
          state.status === "error" ? "text-ember" : "text-bone/40"
        }`}
      >
        {state.status === "saving" ? "Saving…" : state.status === "saved" ? "Saved" : state.status === "error" ? state.message : ""}
      </p>
    </li>
  );
}

export default function StepDetails({ data, artworks, setArtworks, queue, go, busy }: StepProps) {
  const replace = (updated: ArtworkItem) => setArtworks((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const stillUploading = items.filter((it) => it.status !== "error").length;

  return (
    <div className="flex flex-col items-center">
      <StepHeader
        step={3}
        title={
          <>
            A few words
            <br />
            <span className="italic">for the wall labels.</span>
          </>
        }
        lede={
          <>
            Title, year, medium and size. Each field saves as you leave it; a real size also hangs the piece at its true scale.
            {data.ai ? (
              <>
                {" "}
                Stuck for words? <span className="text-bone/70">Suggest</span> offers a title, medium and tags to use or discard. {SUGGEST_PRIVACY}
              </>
            ) : null}
          </>
        }
      />

      <div className="mt-12 w-full">
        <div className="hidden grid-cols-[4.5rem_2fr_0.7fr_1.4fr_1.5fr] gap-x-6 border-b border-bone/15 pb-3 text-[0.5625rem] uppercase tracking-[0.3em] text-bone/45 md:grid">
          <span />
          <span>Title</span>
          <span>Year</span>
          <span>Medium</span>
          <span>Size</span>
        </div>
        {artworks.length ? (
          <ul>
            {artworks.map((art) => (
              <DetailRow key={art.id} artwork={art} ai={data.ai} onSaved={replace} />
            ))}
          </ul>
        ) : (
          <p className="py-10 text-center text-sm font-light text-bone/50">Your walls are empty. Upload your first piece.</p>
        )}
        {stillUploading ? (
          <p className="pt-5 text-xs font-light text-bone/45">
            {stillUploading} more {stillUploading === 1 ? "piece is" : "pieces are"} still uploading; {stillUploading === 1 ? "it" : "they"}&apos;ll appear here.
          </p>
        ) : null}
      </div>

      <StepActions>
        <button type="button" onClick={() => go(2)} disabled={busy} className="btn-ghost">
          Back
        </button>
        <button type="button" onClick={() => go(4)} disabled={busy} className="btn-ghost">
          Skip, I&apos;ll do it later
        </button>
        <button type="button" onClick={() => go(4)} disabled={busy} className="btn-primary">
          Continue
        </button>
      </StepActions>
    </div>
  );
}
