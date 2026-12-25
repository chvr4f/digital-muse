"use client";

import { useState, type FormEvent } from "react";
import { updateMuseum } from "@/app/studio/actions";
import { CURRENCIES, type Currency } from "@/lib/money";
import { isPlaceholderName, PLACEHOLDER_MESSAGE } from "@/lib/museumName";
import { ROOM_STYLES, type RoomStyle } from "@/lib/room";
import { museumDomain } from "@/lib/slug";
import type { Units } from "@/lib/units";
import { useUnsaved } from "@/lib/useUnsaved";
import { FormNotice } from "@/components/auth/fields";
import { cleanSlugInput, useSlugCheck } from "@/components/onboarding/useSlugCheck";
import { OpenSwitch } from "./OpenDoors";
import SavedSwitch, { ListedSwitch } from "./SavedSwitch";
import { Thumb, fieldLabel, inputClass, selectClass } from "./ui";

/** The museum's name, address, default room style, how it writes prices and sizes, and who gets in. */
export default function MuseumForm({
  museum,
  gaps,
}: {
  museum: {
    name: string;
    slug: string;
    room_style: RoomStyle;
    is_published: boolean;
    currency: Currency;
    units: Units;
    is_listed: boolean;
    guest_signatures: boolean;
  };
  /** What visitors would find missing; opening warns about these. */
  gaps: string[];
}) {
  const [saved, setSaved] = useState(museum);
  const [name, setName] = useState(museum.name);
  const [slug, setSlug] = useState(museum.slug);
  const [style, setStyle] = useState<RoomStyle>(museum.room_style);
  const [currency, setCurrency] = useState<Currency>(museum.currency);
  const [units, setUnits] = useState<Units>(museum.units);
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
  const changed =
    name.trim() !== saved.name ||
    slug !== saved.slug ||
    style !== saved.room_style ||
    currency !== saved.currency ||
    units !== saved.units;
  useUnsaved(changed);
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
    const result = await updateMuseum({ name, slug, room_style: style, currency, units })
      .catch(() => ({ ok: false as const, error: "Couldn't reach the studio. Check your connection and try again." }))
      .finally(() => setSaving(false));
    if (result.ok) {
      const next = { ...saved, name: result.museum.name, slug: result.museum.slug, room_style: style, currency, units };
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
      <div className="flex flex-col gap-6">
        <OpenSwitch published={museum.is_published} gaps={gaps} />
        <ListedSwitch on={museum.is_listed} />
        <SavedSwitch
          field="guest_signatures"
          on={museum.guest_signatures}
          label="Guests can sign the guestbook"
          hint="Visitors without an account leave a name and a few words. Nothing goes on the wall until you let it in."
        />
      </div>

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
              Links and QR codes for {museumDomain(saved.slug)} keep working: they lead to the new address.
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
                  <span className={`text-[0.75rem] uppercase tracking-[0.22em] ${style === s.id ? "text-gilt" : "text-bone/65"}`}>
                    {s.name}
                  </span>
                  {style === s.id ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gilt" /> : null}
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs font-light text-bone/45">Rooms set to the museum default follow this. Each room can also choose its own.</p>
        </fieldset>

        <div className="grid gap-8 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Prices in</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className={selectClass}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code} className="bg-ink">
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            <span className="text-xs font-light text-bone/45">Changes how prices are written, not the amounts.</span>
          </label>
          <label className="flex flex-col gap-2">
            <span className={fieldLabel}>Sizes in</span>
            <select value={units} onChange={(e) => setUnits(e.target.value as Units)} className={selectClass}>
              <option value="cm" className="bg-ink">
                Centimetres
              </option>
              <option value="in" className="bg-ink">
                Inches
              </option>
            </select>
            <span className="text-xs font-light text-bone/45">On your labels and in the Studio. Pieces keep their real size.</span>
          </label>
        </div>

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
