"use client";

import { useState, type FormEvent } from "react";
import { updateMuseum } from "@/app/studio/actions";
import { isPlaceholderName, PLACEHOLDER_MESSAGE } from "@/lib/museumName";
import { ROOM_STYLES, type RoomStyle } from "@/lib/room";
import { museumDomain } from "@/lib/slug";
import { FormNotice } from "@/components/auth/fields";
import { cleanSlugInput, useSlugCheck } from "@/components/onboarding/useSlugCheck";
import { Switch, Thumb, fieldLabel, inputClass } from "./ui";
import { useMuseumOpen } from "./useMuseumOpen";

/** The museum's name, address, default room style, and whether it's open. */
export default function MuseumForm({
  museum,
}: {
  museum: { name: string; slug: string; room_style: RoomStyle; is_published: boolean };
}) {
  const [saved, setSaved] = useState(museum);
  const [name, setName] = useState(museum.name);
  const [slug, setSlug] = useState(museum.slug);
  const [style, setStyle] = useState<RoomStyle>(museum.room_style);
  const { isOpen: open, pending: switching, error: switchError, toggle: toggleOpen } = useMuseumOpen(museum.is_published);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const [saving, setSaving] = useState(false);
  const check = useSlugCheck(slug, saved.slug);

  const slugMessage =
    errors.slug ||
    (check.status === "checking"
      ? "Checking the address…"
      : check.status === "available"
        ? slug === saved.slug
          ? "Your current address."
          : "This address is free."
        : check.message);
  const slugTone =
    errors.slug || ["taken", "invalid", "error"].includes(check.status)
      ? "text-ember"
      : check.status === "available" && slug !== saved.slug
        ? "text-gilt"
        : "text-bone/45";
  const changed = name.trim() !== saved.name || slug !== saved.slug || style !== saved.room_style;
  const blocked = saving || !changed || ["checking", "taken", "invalid"].includes(check.status);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setNotice(null);
    if (name.trim() !== saved.name && isPlaceholderName(name)) {
      setErrors({ name: name.trim() ? PLACEHOLDER_MESSAGE : "Give your museum a name." });
      return;
    }
    setSaving(true);
    const result = await updateMuseum({ name, slug, room_style: style }).finally(() => setSaving(false));
    if (result.ok) {
      const next = { ...saved, name: result.museum.name, slug: result.museum.slug, room_style: style };
      setSaved(next);
      setName(next.name);
      setSlug(next.slug);
      setNotice({ text: "Museum saved.", tone: "info" });
    } else {
      if ("fields" in result && result.fields) setErrors(result.fields);
      setNotice({ text: result.error, tone: "error" });
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <Switch
        checked={open}
        onClick={toggleOpen}
        disabled={switching}
        label={switching ? "Saving…" : open ? "Open to visitors" : "Closed: private preview"}
        hint={open ? "Anyone with the link can walk in." : "Only you can see it until you open it."}
      />
      {switchError ? <FormNotice>{switchError}</FormNotice> : null}

      <form onSubmit={submit} noValidate className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          <label htmlFor="museum-name" className={fieldLabel}>
            Museum name
          </label>
          <input
            id="museum-name"
            value={name}
            onChange={(e) => {
              setErrors((x) => ({ ...x, name: "" }));
              setName(e.target.value);
            }}
            maxLength={80}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "museum-name-error" : undefined}
            className={inputClass}
          />
          {errors.name ? (
            <p id="museum-name-error" className="text-xs font-light text-ember">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="museum-slug" className={fieldLabel}>
            Address
          </label>
          <div className="flex items-end border-b border-bone/20 transition-colors focus-within:border-gilt">
            <input
              id="museum-slug"
              value={slug}
              onChange={(e) => {
                setErrors((x) => ({ ...x, slug: "" }));
                setSlug(cleanSlugInput(e.target.value));
              }}
              spellCheck={false}
              autoCapitalize="none"
              aria-describedby="museum-slug-status"
              aria-invalid={slugTone === "text-ember" ? true : undefined}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[0.9375rem] font-light text-bone focus:outline-none"
            />
            <span className="pb-2.5 text-[0.9375rem] font-light text-bone/35">.muse.app</span>
          </div>
          <p id="museum-slug-status" aria-live="polite" className={`text-xs font-light ${slugTone}`}>
            {slugMessage || " "}
          </p>
          {slug !== saved.slug ? (
            <p className="text-xs font-light text-bone/45">
              Links and QR codes for {museumDomain(saved.slug)} stop working once you save.
            </p>
          ) : null}
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className={`${fieldLabel} mb-3`}>Room style for new rooms</legend>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ROOM_STYLES.map((s) => (
              <label
                key={s.id}
                className={`group cursor-pointer overflow-hidden rounded-sm border transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-gilt ${
                  style === s.id ? "border-gilt" : "border-bone/10 hover:border-bone/30"
                }`}
              >
                <input
                  type="radio"
                  name="room-style"
                  value={s.id}
                  checked={style === s.id}
                  onChange={() => setStyle(s.id)}
                  className="sr-only"
                />
                <span className="block aspect-[3/2] overflow-hidden bg-charcoal">
                  <Thumb src={s.preview} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                </span>
                <span className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className={`text-[0.625rem] uppercase tracking-[0.22em] ${style === s.id ? "text-gilt" : "text-bone/65"}`}>
                    {s.name}
                  </span>
                  {style === s.id ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gilt" /> : null}
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs font-light text-bone/45">Rooms set to the museum default follow this. Each room can also choose its own.</p>
        </fieldset>

        <div className="flex flex-wrap items-center gap-5">
          <button type="submit" disabled={blocked} className="btn-primary btn-compact disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Saving…" : "Save museum"}
          </button>
          <div aria-live="polite" className="min-w-0 flex-1">
            {notice ? (
              notice.tone === "error" ? (
                <FormNotice>{notice.text}</FormNotice>
              ) : (
                <p className="text-xs font-light text-bone/55">{notice.text}</p>
              )
            ) : null}
          </div>
        </div>
      </form>
    </div>
  );
}
