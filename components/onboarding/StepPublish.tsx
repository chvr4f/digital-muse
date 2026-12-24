"use client";

import { useMemo, useState } from "react";
import { renderSVG } from "uqr";
import { finishOnboarding, setPublished } from "@/app/onboarding/actions";
import { readiness } from "@/lib/readiness";
import { museumDomain, museumUrl } from "@/lib/slug";
import { FormNotice } from "@/components/auth/fields";
import { useOpenDoors } from "@/components/studio/OpenDoors";
import { StepActions, StepHeader } from "./ui";
import type { StepProps } from "./Wizard";

export default function StepPublish({ data, museum, setMuseum, artworks, placements, rooms, go, busy }: StepProps) {
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = museum?.slug ?? "";
  const url = museumUrl(slug, data.origin);
  const open = Boolean(museum?.is_published);
  const qr = useMemo(
    () => renderSVG(url, { border: 2, ecc: "M", pixelSize: 8, whiteColor: "#ece7dd", blackColor: "#09090b" }),
    [url],
  );

  const onWalls = new Set(placements.map((p) => p.artwork_id));
  const ready = readiness({
    museumName: museum?.name ?? "",
    bio: data.profile.bio,
    avatarUrl: data.profile.avatarUrl,
    contactEmail: data.profile.contactEmail,
    website: data.profile.website,
    artworkCount: artworks.length,
    hung: artworks.filter((a) => onWalls.has(a.id)),
    firstRoomId: rooms[0]?.id ?? null,
  });

  const setOpen = async (next: boolean) => {
    setError(null);
    setSaving(true);
    const result = await setPublished(next).finally(() => setSaving(false));
    if (result.ok) setMuseum(result.museum);
    else setError(result.error);
  };
  const doors = useOpenDoors({
    gaps: ready.gaps,
    onChange: (next) => void setOpen(next),
    afterword: "Open now and finish as you go, or keep it closed and finish first: your Studio has a checklist for each one.",
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Couldn't copy. Select the link and copy it by hand.");
    }
  };

  const finish = async () => {
    setError(null);
    setLeaving(true);
    // redirects to /studio on success
    const result = await finishOnboarding();
    setLeaving(false);
    if (result && !result.ok) setError(result.error);
  };

  return (
    <div className="flex flex-col items-center">
      <StepHeader
        step={7}
        title={
          <>
            Open
            <br />
            <span className="italic">the doors.</span>
          </>
        }
        lede={
          open
            ? "Your museum is open. Anyone with the link can walk in."
            : ready.gaps.length
              ? "Until you open it, only you can see it. Your Studio has a short checklist for opening day."
              : "Your museum is ready. Until you open it, only you can see it."
        }
      />

      <div className="mt-12 grid w-full max-w-3xl items-center gap-10 rounded-sm border border-gilt/30 bg-[#141210]/70 p-8 backdrop-blur-md md:grid-cols-[1fr_auto] md:p-10">
        <div className="flex flex-col gap-8 text-left">
          <button
            type="button"
            role="switch"
            aria-checked={open}
            onClick={() => doors.request(!open)}
            disabled={saving}
            className="group flex items-center gap-5 text-left disabled:opacity-60"
          >
            <span
              aria-hidden
              className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-300 ${
                open ? "border-gilt bg-gilt/25" : "border-bone/25 bg-bone/5"
              }`}
            >
              <span
                className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full transition-all duration-300 ${
                  open ? "left-6 bg-gilt" : "left-1 bg-bone/60"
                }`}
              />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[0.6875rem] uppercase tracking-[0.32em] text-bone">
                {saving ? "Saving…" : open ? "Open to visitors" : "Closed: private preview"}
              </span>
              <span className="text-xs font-light text-bone/50">
                {open ? "Close it again any time from your studio." : "Switch on to let visitors in."}
              </span>
            </span>
          </button>

          <div className="flex flex-col gap-3">
            <p className="text-[0.625rem] uppercase tracking-[0.35em] text-bone/55">Its address</p>
            <p className="font-display text-3xl font-light text-bone">{museumDomain(slug)}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={url} target="_blank" rel="noreferrer" className="nav-link break-all text-xs font-light text-bone/60 hover:text-bone">
                {url}
              </a>
              <button
                type="button"
                onClick={copy}
                className="text-[0.625rem] uppercase tracking-[0.3em] text-gilt transition-colors hover:text-bone"
              >
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
            <p aria-live="polite" className="sr-only">
              {copied ? "Link copied" : ""}
            </p>
          </div>
        </div>

        <figure className="flex flex-col items-center gap-3">
          <div
            role="img"
            aria-label={`QR code for ${url}`}
            className={`w-40 overflow-hidden rounded-sm transition-opacity [&>svg]:h-auto [&>svg]:w-full ${open ? "" : "opacity-60"}`}
            dangerouslySetInnerHTML={{ __html: qr }}
          />
          <figcaption className="text-[0.5625rem] uppercase tracking-[0.3em] text-bone/45">Scan to visit</figcaption>
        </figure>
      </div>

      {doors.dialog}
      <StepActions note={error ? <div className="w-full max-w-md"><FormNotice>{error}</FormNotice></div> : null}>
        <button type="button" onClick={() => go(6)} disabled={busy || leaving} className="btn-ghost">
          Back
        </button>
        <button type="button" onClick={finish} disabled={busy || leaving} className="btn-primary disabled:opacity-60">
          {leaving ? "Opening your studio…" : "Go to your Studio"}
        </button>
      </StepActions>
    </div>
  );
}
