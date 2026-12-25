"use client";

import { useId, useState, type FormEvent } from "react";
import { draftIntro } from "@/app/ai/actions";
import { setRoomDates, updateRoom } from "@/app/studio/actions";
import type { StudioRoom } from "@/app/studio/types";
import { datesLine } from "@/lib/exhibition";
import { INTRO_MAX } from "@/lib/limits";
import { planIncludes, type PlanSlug } from "@/lib/plans";
import { useUnsaved } from "@/lib/useUnsaved";
import { FormNotice } from "@/components/auth/fields";
import Icon from "@/components/ui/Icon";
import FeatureButton from "./FeatureButton";
import { SectionTitle, Switch, fieldLabel, inputClass, textButton } from "./ui";

/** The introduction by the room's door and the days it's on show. */
export default function ShowPanel({
  room,
  hung,
  plan,
  ai,
  onSaved,
}: {
  room: StudioRoom;
  /** How many pieces hang here. */
  hung: number;
  plan: PlanSlug;
  ai: boolean;
  onSaved: (room: StudioRoom) => void;
}) {
  return (
    <section aria-labelledby="room-show" className="rounded-md border border-bone/12 bg-plaque p-5 md:p-7">
      <SectionTitle>
        <span id="room-show">By the door</span>
      </SectionTitle>
      <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <Introduction room={room} hung={hung} plan={plan} ai={ai} onSaved={onSaved} />
        <Dates room={room} onSaved={onSaved} />
      </div>
    </section>
  );
}

function Introduction({
  room,
  hung,
  plan,
  ai,
  onSaved,
}: {
  room: StudioRoom;
  hung: number;
  plan: PlanSlug;
  ai: boolean;
  onSaved: (room: StudioRoom) => void;
}) {
  const id = useId();
  const [text, setText] = useState(room.intro ?? "");
  const [saved, setSaved] = useState(room.intro ?? "");
  const [busy, setBusy] = useState<"saving" | "drafting" | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const dirty = text.trim() !== saved;
  useUnsaved(dirty);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("saving");
    setNotice(null);
    const result = await updateRoom({ id: room.id, intro: text }).catch(() => null);
    setBusy(null);
    if (!result?.ok) return setNotice({ text: result?.error ?? "Couldn't reach the studio. Try again.", tone: "error" });
    setSaved(result.room.intro ?? "");
    setText(result.room.intro ?? "");
    setNotice({ text: result.room.intro ? "Up by the door." : "Taken down.", tone: "info" });
    onSaved(result.room);
  };

  const draft = async () => {
    setBusy("drafting");
    setNotice(null);
    const result = await draftIntro({ roomId: room.id }).catch(() => null);
    setBusy(null);
    if (!result?.ok) return setNotice({ text: result?.error ?? "The curator couldn't be reached just now.", tone: "error" });
    setText(result.intro);
    setNotice({ text: "A draft to make your own. Nothing is up until you save it.", tone: "info" });
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label htmlFor={`${id}-intro`} className={fieldLabel}>
        Introduction
      </label>
      <textarea
        id={`${id}-intro`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        maxLength={INTRO_MAX}
        aria-describedby={`${id}-count`}
        placeholder="What brings these pieces together. Visitors read it at the door, before they walk in."
        className={`${inputClass} resize-y leading-relaxed`}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-5">
          <button type="submit" disabled={!dirty || busy !== null} className="btn-primary btn-compact disabled:opacity-50">
            {busy === "saving" ? "Saving…" : "Save"}
          </button>
          {!ai ? null : planIncludes(plan, "curator") ? (
            <button type="button" onClick={draft} disabled={busy !== null || hung < 2} className={textButton}>
              <Icon name="spark" className="mr-1.5 inline h-4 w-4 align-[-0.2em]" />
              {busy === "drafting" ? "Reading the walls…" : "Draft it for me"}
            </button>
          ) : (
            <FeatureButton feature="ai-curator" plan={plan} className={textButton}>
              <Icon name="spark" className="mr-1.5 inline h-4 w-4 align-[-0.2em]" />
              Draft it for me
            </FeatureButton>
          )}
        </div>
        <span id={`${id}-count`} className="text-note text-stone lining-nums">
          {text.length} / {INTRO_MAX}
        </span>
      </div>
      <div aria-live="polite">
        {notice?.tone === "error" ? (
          <FormNotice>{notice.text}</FormNotice>
        ) : notice ? (
          <p className="text-note text-ash">{notice.text}</p>
        ) : null}
      </div>
    </form>
  );
}

function Dates({ room, onSaved }: { room: StudioRoom; onSaved: (room: StudioRoom) => void }) {
  const id = useId();
  const [opensOn, setOpensOn] = useState(room.opens_on ?? "");
  const [closesOn, setClosesOn] = useState(room.closes_on ?? "");
  const [keep, setKeep] = useState(room.keep_after);
  const [saved, setSaved] = useState(room);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const dirty = opensOn !== (saved.opens_on ?? "") || closesOn !== (saved.closes_on ?? "") || keep !== saved.keep_after;
  useUnsaved(dirty);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setNotice(null);
    const result = await setRoomDates({ id: room.id, opens_on: opensOn, closes_on: closesOn, keep_after: keep }).catch(() => null);
    setSaving(false);
    if (!result?.ok) {
      if (result && "fields" in result && result.fields) setErrors(result.fields);
      return setNotice({ text: result?.error ?? "Couldn't reach the studio. Try again.", tone: "error" });
    }
    setSaved(result.room);
    const line = datesLine({ opensOn: result.room.opens_on, closesOn: result.room.closes_on });
    setNotice({ text: line ? `Saved. The door says: ${line}.` : "Saved. The room is always on show.", tone: "info" });
    onSaved(result.room);
  };

  const field = (key: "opens_on" | "closes_on", label: string, value: string, set: (v: string) => void) => (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-${key}`} className={fieldLabel}>
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        type="date"
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `${id}-${key}-error` : `${id}-dates-hint`}
        className={`${inputClass} [color-scheme:dark]`}
      />
      {errors[key] ? (
        <p id={`${id}-${key}-error`} className="text-note text-ember">
          {errors[key]}
        </p>
      ) : null}
    </div>
  );

  return (
    <form onSubmit={save} className="flex flex-col gap-5" noValidate>
      <div className="grid grid-cols-2 gap-4">
        {field("opens_on", "Opens", opensOn, setOpensOn)}
        {field("closes_on", "Closes", closesOn, setClosesOn)}
      </div>
      <p id={`${id}-dates-hint`} className="text-note text-ash">
        Leave both empty and the room is always on show. Until it opens, visitors see its name and date, not its pieces;
        your followers hear about it on the day.
      </p>
      <Switch
        checked={keep}
        onClick={() => setKeep((v) => !v)}
        label="Keep it after it closes"
        hint={keep ? "It moves to your past exhibitions, where visitors can still walk it." : "Once closed, only you can see it."}
      />
      <div className="flex flex-wrap items-center gap-5">
        <button type="submit" disabled={!dirty || saving} className="btn-primary btn-compact disabled:opacity-50">
          {saving ? "Saving…" : "Save dates"}
        </button>
        <div aria-live="polite" className="min-w-0 flex-1">
          {notice?.tone === "error" ? (
            <FormNotice>{notice.text}</FormNotice>
          ) : notice ? (
            <p className="text-note text-ash">{notice.text}</p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
