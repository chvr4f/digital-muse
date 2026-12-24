"use client";

import { useRef, useState, type FormEvent } from "react";
import { removeAvatar, setAvatar, updateProfile } from "@/app/studio/actions";
import { MAX_FILE_BYTES, prepareImage, uploadObject } from "@/lib/upload";
import { FormNotice } from "@/components/auth/fields";
import { useRefreshNudge } from "./RefreshNudge";
import { ProgressLine, Thumb, fieldLabel, inputClass, textButton } from "./ui";

/** Name, bio and portrait, shown on the museum's welcome wall. */
export default function ProfileForm({
  userId,
  displayName,
  bio,
  contactEmail,
  website,
  avatarUrl,
}: {
  userId: string;
  displayName: string | null;
  bio: string | null;
  contactEmail: string | null;
  website: string | null;
  avatarUrl: string | null;
}) {
  const [name, setName] = useState(displayName ?? "");
  const [text, setText] = useState(bio ?? "");
  const [email, setEmail] = useState(contactEmail ?? "");
  const [site, setSite] = useState(website ?? "");
  const [saved, setSaved] = useState({ name: displayName ?? "", bio: bio ?? "", email: contactEmail ?? "", site: website ?? "" });
  const [avatar, setAvatarUrl] = useState(avatarUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const afterSave = useRefreshNudge();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "·";
  const changed =
    name.trim() !== saved.name ||
    text.trim() !== saved.bio.trim() ||
    email.trim() !== saved.email ||
    site.trim() !== saved.site;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErrors({});
    setNotice(null);
    setSaving(true);
    const result = await updateProfile({ display_name: name, bio: text, contact_email: email, website: site }).finally(() =>
      setSaving(false),
    );
    if (result.ok) {
      const p = result.profile;
      setName(p.display_name ?? "");
      setText(p.bio ?? "");
      setEmail(p.contact_email ?? "");
      setSite(p.website ?? "");
      setSaved({ name: p.display_name ?? "", bio: p.bio ?? "", email: p.contact_email ?? "", site: p.website ?? "" });
      setNotice({ text: "Profile saved.", tone: "info" });
      afterSave();
    } else {
      if ("fields" in result && result.fields) setErrors(result.fields);
      setNotice({ text: result.error, tone: "error" });
    }
  };

  const pick = async (picked: File | undefined) => {
    if (!picked) return;
    setNotice(null);
    if (!picked.type.startsWith("image/") && !/\.(heic|heif|avif)$/i.test(picked.name)) {
      return setNotice({ text: "Choose an image for your portrait.", tone: "error" });
    }
    if (picked.size > MAX_FILE_BYTES) return setNotice({ text: "That image is over 60 MB.", tone: "error" });
    setUploading(0);
    try {
      // a portrait only needs the small version
      const prepared = await prepareImage(picked);
      const id = crypto.randomUUID();
      await uploadObject(`${userId}/avatar-${id}.${prepared.thumb.ext}`, prepared.thumb.blob, (n) =>
        setUploading(n / prepared.thumb.blob.size),
      );
      const result = await setAvatar({ id, ext: prepared.thumb.ext });
      if (result.ok) {
        setAvatarUrl(result.avatarUrl);
        setNotice({ text: "Portrait updated.", tone: "info" });
        afterSave();
      } else setNotice({ text: result.error, tone: "error" });
    } catch {
      setNotice({ text: "The portrait didn't upload. Try again, or try a JPEG.", tone: "error" });
    } finally {
      setUploading(null);
    }
  };

  const clearAvatar = async () => {
    setNotice(null);
    const result = await removeAvatar();
    if (result.ok) {
      setAvatarUrl(null);
      afterSave();
    } else setNotice({ text: result.error, tone: "error" });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-8">
      <div className="flex items-center gap-6">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-gilt/40 bg-charcoal">
          {avatar ? (
            <Thumb src={avatar} alt="Your portrait" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden className="flex h-full w-full items-center justify-center font-display text-3xl text-bone/50">
              {initials}
            </span>
          )}
          {uploading !== null ? (
            <span className="absolute inset-x-3 bottom-4">
              <ProgressLine value={uploading} />
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-xs font-light text-bone/50">Shown beside your name on the museum&apos;s welcome wall.</p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => file.current?.click()} disabled={uploading !== null} className={textButton}>
              {uploading !== null ? "Uploading…" : avatar ? "Change portrait" : "Add a portrait"}
            </button>
            {avatar ? (
              <button type="button" onClick={clearAvatar} disabled={uploading !== null} className={`${textButton} text-bone/50`}>
                Remove
              </button>
            ) : null}
          </div>
          <input
            ref={file}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
            hidden
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="profile-name" className={fieldLabel}>
          Name
        </label>
        <input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          autoComplete="name"
          placeholder="How visitors will know you"
          aria-invalid={errors.display_name ? true : undefined}
          className={inputClass}
        />
        {errors.display_name ? <p className="text-xs font-light text-ember">{errors.display_name}</p> : null}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="profile-bio" className={fieldLabel}>
          Bio
        </label>
        <textarea
          id="profile-bio"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={2000}
          placeholder="A few lines about you and your work, for the welcome wall."
          aria-invalid={errors.bio ? true : undefined}
          className={`${inputClass} resize-y leading-relaxed`}
        />
        <div className="flex justify-between">
          {errors.bio ? <p className="text-xs font-light text-ember">{errors.bio}</p> : <span />}
          <span className="text-[0.75rem] text-bone/30">{text.length} / 2000</span>
        </div>
      </div>

      <fieldset className="flex flex-col gap-6">
        <legend className="mb-1 text-xs font-light leading-relaxed text-bone/50">
          How visitors reach you. Both appear on your museum&apos;s last wall once it&apos;s open; leave them empty to stay
          private.
        </legend>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label htmlFor="profile-email" className={fieldLabel}>
              Contact email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              autoComplete="email"
              spellCheck={false}
              placeholder="studio@example.com"
              aria-invalid={errors.contact_email ? true : undefined}
              className={inputClass}
            />
            {errors.contact_email ? <p className="text-xs font-light text-ember">{errors.contact_email}</p> : null}
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="profile-website" className={fieldLabel}>
              Website
            </label>
            <input
              id="profile-website"
              type="url"
              inputMode="url"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              maxLength={2048}
              autoComplete="url"
              spellCheck={false}
              placeholder="yourname.art"
              aria-invalid={errors.website ? true : undefined}
              className={inputClass}
            />
            {errors.website ? <p className="text-xs font-light text-ember">{errors.website}</p> : null}
          </div>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-5">
        <button
          type="submit"
          disabled={saving || !changed}
          className="btn-primary btn-compact disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save profile"}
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
  );
}
