"use client";

import { useEffect, useRef, useState } from "react";
import { suggestArtworkLabel } from "@/app/ai/actions";
import type { LabelSuggestion } from "@/lib/ai/label";
import { textButton } from "@/components/studio/ui";

export type SuggestField = "title" | "medium" | "tags";

/** Said once wherever suggestions are offered. */
export const SUGGEST_PRIVACY = "An outside AI service looks at a small copy of the image to suggest, and keeps nothing.";

/**
 * "Suggest" for one piece: asks the AI for a title, medium and tags, then lets the member
 * use or discard each one. Nothing changes until they choose "Use".
 *
 * onUse returns an error message, or null when the value was taken.
 */
export default function LabelSuggest({
  artworkId,
  pieceName,
  onUse,
  compact = false,
  className = "",
}: {
  artworkId: string;
  /** For button names: "Harbour at dawn", or "this piece". */
  pieceName: string;
  onUse: (field: SuggestField, value: string | string[]) => Promise<string | null> | string | null;
  compact?: boolean;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "asking" | "open">("idle");
  const [suggestion, setSuggestion] = useState<LabelSuggestion | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [using, setUsing] = useState<SuggestField | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // focus follows the card: onto it once drawn (the Suggest button is gone), back to Suggest when it closes
  useEffect(() => {
    if (status === "open") {
      wasOpen.current = true;
      panel.current?.focus();
    } else if (status === "idle" && wasOpen.current) {
      wasOpen.current = false;
      button.current?.focus();
    }
  }, [status]);

  const ask = async () => {
    setStatus("asking");
    setMessage(null);
    const result = await suggestArtworkLabel({ artworkId }).catch(() => null);
    if (!result || !result.ok) {
      setStatus("idle");
      setMessage({ text: result?.error ?? "The curator couldn't be reached just now. Try again in a moment.", error: true });
      return;
    }
    setSuggestion(result.suggestion);
    setLeft(result.left);
    setStatus("open");
  };

  /** Takes a field off the card; closes it when nothing is left to decide. */
  const settle = (field: SuggestField, said: string) => {
    setSuggestion((s) => {
      if (!s) return s;
      const next = { ...s, [field]: field === "tags" ? [] : null };
      if (!next.title && !next.medium && next.tags.length === 0) {
        setStatus("idle");
        return null;
      }
      return next;
    });
    setMessage({ text: said });
  };

  const use = async (field: SuggestField) => {
    if (!suggestion) return;
    const value = field === "tags" ? suggestion.tags : suggestion[field];
    if (!value || (Array.isArray(value) && value.length === 0)) return;
    setUsing(field);
    const error = await onUse(field, value);
    setUsing(null);
    if (error) {
      setMessage({ text: error, error: true });
      return;
    }
    settle(field, field === "tags" ? "Tags added." : field === "title" ? "Title used." : "Medium used.");
  };

  const dropTag = (tag: string) =>
    setSuggestion((s) => {
      if (!s) return s;
      const tags = s.tags.filter((t) => t !== tag);
      if (!s.title && !s.medium && tags.length === 0) {
        setStatus("idle");
        return null;
      }
      return { ...s, tags };
    });

  const close = () => {
    setSuggestion(null);
    setStatus("idle");
    setMessage({ text: "Suggestions discarded." });
  };

  const row = (field: "title" | "medium", label: string, value: string | null) =>
    value ? (
      <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1.5">
        <div className="flex min-w-0 items-baseline gap-3">
          <span className="w-20 shrink-0 text-[0.75rem] uppercase tracking-[0.3em] text-bone/40">{label}</span>
          <span className={field === "title" ? "font-display text-lg font-light italic text-bone" : "text-sm font-light text-bone/85"}>
            {value}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <button type="button" onClick={() => use(field)} disabled={using !== null} className={textButton} aria-label={`Use the suggested ${label.toLowerCase()}: ${value}`}>
            {using === field ? "Using…" : "Use"}
          </button>
          <button
            type="button"
            onClick={() => settle(field, `${label} discarded.`)}
            disabled={using !== null}
            className={`${textButton} text-bone/45`}
            aria-label={`Discard the suggested ${label.toLowerCase()}`}
          >
            Discard
          </button>
        </div>
      </div>
    ) : null;

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {status !== "open" ? (
          <button
            ref={button}
            type="button"
            onClick={ask}
            disabled={status === "asking"}
            aria-busy={status === "asking" || undefined}
            className={`${textButton} inline-flex items-baseline gap-2 text-left ${status === "asking" ? "animate-pulse" : ""}`}
            aria-label={status === "asking" ? `Reading ${pieceName}…` : `Suggest a title, medium and tags for ${pieceName}`}
          >
            <span aria-hidden className="text-[0.75rem] leading-none">✦</span>
            {status === "asking" ? "Reading the piece…" : compact ? "Suggest" : "Suggest a title, medium and tags"}
          </button>
        ) : null}
        <p aria-live="polite" className={`text-[0.75rem] font-light ${message?.error ? "text-ember" : "text-bone/40"}`}>
          {message?.text ?? ""}
        </p>
      </div>

      {status === "open" && suggestion ? (
        <div
          ref={panel}
          tabIndex={-1}
          role="group"
          aria-label={`Suggestions for ${pieceName}`}
          className="flex flex-col gap-4 rounded-sm border border-gilt/25 bg-gilt/[0.04] p-4 focus:outline-none md:p-5"
        >
          <div className="flex items-baseline justify-between gap-4">
            <p className="museum-label">Suggested from the image</p>
            <button type="button" onClick={close} disabled={using !== null} className={`${textButton} text-bone/45`}>
              Discard all
            </button>
          </div>

          {row("title", "Title", suggestion.title)}
          {row("medium", "Medium", suggestion.medium)}

          {suggestion.tags.length ? (
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <span className="w-20 shrink-0 text-[0.75rem] uppercase tracking-[0.3em] text-bone/40">Tags</span>
                {suggestion.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1.5 rounded-full border border-gilt/30 py-0.5 pl-3 pr-1.5 text-xs font-light text-bone/80">
                    {tag}
                    <button
                      type="button"
                      onClick={() => dropTag(tag)}
                      aria-label={`Leave out the tag ${tag}`}
                      className="flex h-4 w-4 items-center justify-center rounded-full text-bone/50 hover:text-ember"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <button
                  type="button"
                  onClick={() => use("tags")}
                  disabled={using !== null}
                  className={textButton}
                  aria-label={`Add the suggested tags: ${suggestion.tags.join(", ")}`}
                >
                  {using === "tags" ? "Adding…" : "Add"}
                </button>
                <button
                  type="button"
                  onClick={() => settle("tags", "Tags discarded.")}
                  disabled={using !== null}
                  className={`${textButton} text-bone/45`}
                  aria-label="Discard the suggested tags"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : null}

          {left !== null ? (
            <p className="text-[0.75rem] font-light text-bone/35">
              {left} {left === 1 ? "suggestion" : "suggestions"} left today.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
