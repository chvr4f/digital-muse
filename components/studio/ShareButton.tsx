"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { screenQr } from "@/lib/qr";
import { museumDomain, museumUrl } from "@/lib/slug";
import { FormNotice } from "@/components/auth/fields";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { useOpenDoors } from "./OpenDoors";
import { Switch, textButton } from "./ui";
import { useMuseumOpen } from "./useMuseumOpen";

/** A button that opens the share card: open switch, address, copy link and QR code. */
export default function ShareButton({
  slug,
  published,
  gaps,
  origin,
  className,
  children,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
}: {
  slug: string;
  published: boolean;
  /** What visitors would find missing; opening warns about these. */
  gaps: string[];
  origin: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const { isOpen, pending, error: switchError, set } = useMuseumOpen(published);
  const doors = useOpenDoors({ gaps, onChange: set });
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const error = switchError ?? copyError;

  const url = museumUrl(slug, origin);
  const qr = useMemo(() => screenQr(url), [url]);

  const copy = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyError("Couldn't copy. Select the link and copy it by hand.");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        className={className}
      >
        {children}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Share your museum">
        <div className="flex flex-col gap-8 p-7 md:p-9">
          <div className="flex items-start justify-between gap-6">
            <div className="flex flex-col gap-3">
              <p className="museum-label">Share</p>
              <h2 className="font-display text-3xl font-light text-bone">{museumDomain(slug)}</h2>
            </div>
            <CloseButton onClick={() => setOpen(false)} />
          </div>

          <Switch
            checked={isOpen}
            onClick={() => doors.request(!isOpen)}
            disabled={pending}
            label={pending ? "Saving…" : isOpen ? "Open to visitors" : "Closed: private preview"}
            hint={isOpen ? "Anyone with the link can walk in." : "Only you can see it until you open it."}
          />

          <div className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
            <div className="flex min-w-0 flex-col gap-3">
              <a href={url} target="_blank" rel="noreferrer" className="nav-link break-all text-sm font-light text-bone/70 hover:text-bone">
                {url}
              </a>
              <button type="button" onClick={copy} className={`self-start ${textButton}`}>
                {copied ? "Copied" : "Copy link"}
              </button>
              <p aria-live="polite" className="sr-only">
                {copied ? "Link copied" : ""}
              </p>
            </div>
            <figure className="flex flex-col items-center gap-2">
              <div
                role="img"
                aria-label={`QR code for ${url}`}
                className={`w-32 overflow-hidden rounded-sm transition-opacity [&>svg]:h-auto [&>svg]:w-full ${isOpen ? "" : "opacity-60"}`}
                dangerouslySetInnerHTML={{ __html: qr }}
              />
              <figcaption className="text-[0.75rem] uppercase tracking-[0.3em] text-bone/45">Scan to visit</figcaption>
            </figure>
          </div>
          {error ? <FormNotice>{error}</FormNotice> : null}
          <p className="border-t border-bone/10 pt-6 text-sm font-light leading-relaxed text-bone/55">
            Printing something?{" "}
            <Link
              href="/studio/share"
              onClick={() => setOpen(false)}
              className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone"
            >
              The share kit
            </Link>{" "}
            has the QR code as a file, a poster, wall labels, and the code to show your museum on your own site.
          </p>
        </div>
      </Dialog>
      {doors.dialog}
    </>
  );
}
