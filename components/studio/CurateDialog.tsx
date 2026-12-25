"use client";

import { useRef, useState } from "react";
import { curateRoom, type CurateProposal } from "@/app/ai/actions";
import type { StudioArtwork } from "@/app/studio/types";
import { CURATE_MODES, type CurateMode } from "@/lib/curate";
import { FormNotice } from "@/components/auth/fields";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { Switch, Thumb } from "./ui";

type Hung = { artwork_id: string; wall_slot: number };

const two = (n: number) => String(n).padStart(2, "0");

/** A row of small pictures in tour order: how the room reads at a glance. */
function Strip({ label, ids, byId }: { label: string; ids: string[]; byId: Map<string, StudioArtwork> }) {
  return (
    <div className="flex items-start gap-4">
      <span className="w-20 shrink-0 pt-2 text-[0.75rem] uppercase tracking-[0.3em] text-bone/45">{label}</span>
      <ol className="flex min-w-0 flex-wrap gap-1.5" aria-label={`${label}: ${ids.map((id) => byId.get(id)?.title || "Untitled").join(", ")}`}>
        {ids.map((id) => {
          const a = byId.get(id);
          return (
            <li key={id} className="h-10 w-10 overflow-hidden rounded-[2px] bg-charcoal ring-1 ring-bone/10">
              {a ? <Thumb src={a.thumb_url ?? a.image_url} alt="" className="h-full w-full object-cover" /> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * The AI curator for one room: choose how to hang it, see the proposed order beside the
 * current one with a note per piece, then accept it (saved) or discard it (nothing changes).
 */
export default function CurateDialog({
  open,
  onClose,
  roomId,
  roomName,
  hung,
  byId,
  notes,
  waiting,
  free,
  ai,
  onAccept,
}: {
  open: boolean;
  onClose: () => void;
  roomId: string;
  roomName: string;
  /** What hangs now, in tour order. */
  hung: Hung[];
  byId: Map<string, StudioArtwork>;
  /** artwork id → its current note. */
  notes: Record<string, string>;
  /** Pieces in the library that hang nowhere, and how many places this room has free. */
  waiting: number;
  free: number;
  /** A provider is configured: without one, colour and date orders still work, without notes. */
  ai: boolean;
  /** Saves the proposal; returns an error message, or null once it's up. */
  onAccept: (proposal: CurateProposal) => Promise<string | null>;
}) {
  const [mode, setMode] = useState<CurateMode>("color");
  const [wantFill, setWantFill] = useState(false);
  const [phase, setPhase] = useState<"choose" | "asking" | "proposal">("choose");
  const [proposal, setProposal] = useState<CurateProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const before = hung.map((h) => h.artwork_id);
  const canFill = Math.min(waiting, free);
  // with fewer than two pieces up, the room can only be hung from the library
  const fill = canFill > 0 && (wantFill || hung.length < 2);
  const position = new Map(before.map((id, i) => [id, i + 1]));

  const close = () => {
    if (accepting) return;
    setPhase("choose");
    setProposal(null);
    setError(null);
    onClose();
  };

  const ask = async () => {
    setPhase("asking");
    setError(null);
    const result = await curateRoom({ roomId, mode, fill }).catch(() => null);
    if (!result || !result.ok) {
      setPhase("choose");
      setError(result?.error ?? "The curator couldn't be reached just now. Try again in a moment.");
      return;
    }
    setProposal(result.proposal);
    setPhase("proposal");
    requestAnimationFrame(() => heading.current?.focus());
  };

  const discard = () => {
    setProposal(null);
    setPhase("choose");
    requestAnimationFrame(() => heading.current?.focus());
  };

  const accept = async () => {
    if (!proposal) return;
    setAccepting(true);
    const failed = await onAccept(proposal);
    setAccepting(false);
    if (failed) {
      setError(failed);
      return;
    }
    setPhase("choose");
    setProposal(null);
    onClose();
  };

  const modeName = CURATE_MODES.find((m) => m.id === (proposal?.mode ?? mode))?.name.toLowerCase();
  const unchanged = proposal ? proposal.slots.length === before.length && proposal.slots.every((s, i) => s.artwork_id === before[i]) : false;
  const newNotes = proposal ? proposal.slots.filter((s) => s.note).length : 0;

  return (
    <Dialog open={open} onClose={close} title={`Curate ${roomName}`} variant="drawer">
      <div className="flex min-h-full flex-col">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 flex-col">
            <p className="museum-label">AI Curator</p>
            <h2 ref={heading} tabIndex={-1} className="truncate font-display text-2xl font-light text-bone focus:outline-none">
              {phase === "proposal" ? `${roomName}, ${modeName}` : `Curate ${roomName}`}
            </h2>
          </div>
          <CloseButton onClick={close} label="Close the curator" />
        </div>

        {hung.length + canFill < 2 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 py-16 text-center">
            <div className="gilt-rule w-16" />
            <p className="font-display text-2xl font-light text-bone">Hang at least two pieces first.</p>
            <p className="max-w-sm text-sm font-light leading-relaxed text-bone/50">
              The curator arranges what&apos;s on these walls and in your library. Upload a few more pieces, then come back.
            </p>
          </div>
        ) : phase !== "proposal" ? (
          <div className="flex flex-1 flex-col gap-7 px-6 py-8 md:px-8">
            <p className="text-sm font-light leading-relaxed text-bone/60">
              {fill
                ? `The curator hangs ${canFill} ${canFill === 1 ? "piece" : "pieces"} from your library${
                    hung.length ? ` with the ${hung.length} already here` : ""
                  }, puts them in order, then writes a one-line note for each.`
                : `The curator keeps the ${hung.length} pieces on the places they fill now and changes only their order, then writes a one-line note for each.`}{" "}
              You see it before anything changes.
            </p>
            {canFill > 0 && hung.length >= 2 ? (
              <Switch
                checked={wantFill}
                onClick={() => setWantFill((v) => !v)}
                disabled={phase === "asking"}
                label="Bring in pieces from the library"
                hint={`${canFill} ${canFill === 1 ? "piece that hangs" : "pieces that hang"} nowhere yet ${canFill === 1 ? "fits" : "fit"} here.`}
              />
            ) : null}

            <fieldset className="flex flex-col gap-3" disabled={phase === "asking"}>
              <legend className="mb-3 text-[0.75rem] uppercase tracking-[0.35em] text-bone/55">Hang the room</legend>
              {CURATE_MODES.map((m) => {
                const off = m.id === "theme" && !ai;
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-start gap-4 rounded-sm border p-4 transition-colors has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-gilt ${
                      mode === m.id ? "border-gilt/60 bg-gilt/[0.06]" : "border-bone/10 hover:border-bone/25"
                    } ${off ? "cursor-not-allowed opacity-45" : ""}`}
                  >
                    <input
                      type="radio"
                      name="curate-mode"
                      value={m.id}
                      checked={mode === m.id}
                      disabled={off}
                      onChange={() => setMode(m.id)}
                      className="mt-1 accent-[#bd9160]"
                    />
                    <span className="flex flex-col gap-1">
                      <span className="font-display text-xl font-light text-bone">{m.name}</span>
                      <span className="text-xs font-light leading-relaxed text-bone/50">
                        {off ? "Needs the AI, which isn't switched on here yet." : m.blurb}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {error ? <FormNotice>{error}</FormNotice> : null}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={ask}
                disabled={phase === "asking"}
                aria-busy={phase === "asking" || undefined}
                className="btn-primary self-start disabled:opacity-60"
              >
                {phase === "asking" ? "The curator is walking the room…" : "Propose a hang"}
              </button>
              <p className="text-[0.75rem] font-light leading-relaxed text-bone/40">
                The curator works up to 5 times a day. An outside AI service reads titles, years, tags and colours (not the images) and keeps
                nothing. {mode === "theme" ? "It also does the grouping." : "The order itself is worked out here."}
              </p>
            </div>

            {phase === "asking" ? (
              <ul aria-hidden className="flex flex-col gap-3">
                {[0, 1, 2, 3].map((k) => (
                  <li key={k} className="flex items-center gap-4 motion-safe:animate-pulse">
                    <span className="h-12 w-12 rounded-[2px] bg-bone/10" />
                    <span className="flex flex-1 flex-col gap-2">
                      <span className="h-3 w-1/3 rounded-full bg-bone/10" />
                      <span className="h-2.5 w-3/4 rounded-full bg-bone/5" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : proposal ? (
          <>
            <div className="flex flex-1 flex-col gap-8 px-6 py-8 md:px-8">
              <div className="flex flex-col gap-3 rounded-sm border border-bone/10 bg-[#141210]/60 p-4">
                {before.length ? <Strip label="Before" ids={before} byId={byId} /> : null}
                {before.length ? <div className="gilt-rule ml-16 w-10 opacity-60" /> : null}
                <Strip label="After" ids={proposal.slots.map((s) => s.artwork_id)} byId={byId} />
              </div>

              {proposal.notice ? <p className="text-xs font-light leading-relaxed text-bone/55">{proposal.notice}</p> : null}
              {unchanged ? (
                <p className="text-xs font-light leading-relaxed text-bone/55">
                  The room already runs this way, so the order stays; {newNotes ? "the notes are new." : "nothing would change."}
                </p>
              ) : null}

              <ol className="flex flex-col">
                {proposal.slots.map((s, i) => {
                  const a = byId.get(s.artwork_id);
                  const was = position.get(s.artwork_id);
                  const note = s.note ?? notes[s.artwork_id] ?? null;
                  return (
                    <li key={s.artwork_id} className="grid grid-cols-[2rem_3.5rem_1fr] gap-x-4 border-b border-bone/10 py-4 last:border-b-0">
                      <span className="pt-1 font-display text-lg font-light text-gilt">{two(i + 1)}</span>
                      <span className="h-14 w-14 overflow-hidden rounded-[2px] bg-charcoal">
                        {a ? <Thumb src={a.thumb_url ?? a.image_url} alt="" className="h-full w-full object-cover" /> : null}
                      </span>
                      <span className="flex min-w-0 flex-col gap-1.5">
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="truncate text-sm font-light text-bone">{a?.title || "Untitled"}</span>
                          {a?.year ? <span className="text-xs font-light text-bone/40">{a.year}</span> : null}
                          <span className="text-[0.75rem] uppercase tracking-[0.25em] text-bone/35">
                            {was === undefined ? "New here" : was === i + 1 ? "Stays" : `Was ${two(was)}`}
                          </span>
                        </span>
                        {s.theme ? (
                          <span className="self-start rounded-full border border-gilt/35 px-2 py-0.5 text-[0.75rem] uppercase tracking-[0.22em] text-gilt">
                            {s.theme}
                          </span>
                        ) : null}
                        {note ? (
                          <span className={`text-[0.8125rem] font-light italic leading-relaxed ${s.note ? "text-bone/75" : "text-bone/40"}`}>
                            {note}
                            {s.note ? null : <span className="not-italic"> (current note, kept)</span>}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="sticky bottom-0 flex flex-col gap-3 border-t border-bone/10 bg-[#0e0d0c]/95 px-6 py-4 backdrop-blur md:px-8">
              {error ? <FormNotice>{error}</FormNotice> : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.75rem] font-light text-bone/40">
                  {proposal.left !== null ? `The curator can work ${proposal.left} more ${proposal.left === 1 ? "time" : "times"} today.` : ""}
                </p>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={discard} disabled={accepting} className="btn-ghost btn-compact">
                    Discard
                  </button>
                  <button type="button" onClick={accept} disabled={accepting} className="btn-primary btn-compact disabled:opacity-60">
                    {accepting ? "Hanging…" : "Accept this hang"}
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
