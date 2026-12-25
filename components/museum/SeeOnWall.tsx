"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { arMode, quickLookLink, sceneViewerLink, type ArMode } from "@/lib/ar";
import Dialog, { CloseButton } from "@/components/ui/Dialog";

/** Where Android comes back to when it has no AR: the same page, and we say so. */
const NO_AR = "#no-ar";

const never = () => () => {};
const modeHere = (): ArMode => {
  // Safari says so itself; the other browsers on iPhones open these files too, but don't say
  const says = document.createElement("a").relList?.supports?.("ar") ?? false;
  return arMode(navigator, says || /CriOS\/|EdgiOS\/|FxiOS\//.test(navigator.userAgent));
};

/**
 * "See it on your wall": the piece at its true size, through the phone's own AR viewer. On a
 * computer it offers a code to scan instead; where there's neither, nothing.
 */
export default function SeeOnWall({
  path,
  title,
  size,
  scannable = false,
  className,
}: {
  /** The work's own page, "/m/…/w/…". */
  path: string;
  title: string;
  /** "80 × 60 cm" */
  size: string;
  /** On a computer, offer a code to scan with a phone; otherwise computers get nothing. */
  scannable?: boolean;
  className: string;
}) {
  const mode = useSyncExternalStore<ArMode | null>(never, modeHere, () => null);
  const [scanning, setScanning] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [noAr, setNoAr] = useState(false);

  useEffect(() => {
    const back = () => {
      if (window.location.hash !== NO_AR) return;
      setNoAr(true);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    };
    window.addEventListener("hashchange", back);
    return () => window.removeEventListener("hashchange", back);
  }, []);

  if (mode === null || mode === "none" || (mode === "computer" && !scannable)) return null;

  const open = () => {
    const page = new URL(path, window.location.origin).href;
    if (mode === "computer") {
      setScanning(true);
      // drawn only when someone asks for it
      void import("@/lib/qr").then(({ screenQr }) => setCode(screenQr(page)));
      return;
    }
    const link = document.createElement("a");
    if (mode === "ios") {
      // Safari opens the file in AR only from a link like this one, with a picture as its only child
      link.rel = "ar";
      link.href = quickLookLink(`${page}/ar/piece.usdz`, page);
      link.append(document.createElement("img"));
    } else {
      link.href = sceneViewerLink({ model: `${page}/ar/piece.glb`, title, page, fallback: window.location.href.split("#")[0] + NO_AR });
    }
    link.click();
  };

  return (
    <>
      <button type="button" onClick={open} aria-haspopup={mode === "computer" ? "dialog" : undefined} className={className}>
        See it on your wall
      </button>
      {noAr ? (
        <p role="status" className="basis-full text-xs font-light text-bone/60">
          This phone can&apos;t show it in place. It measures <span className="whitespace-nowrap">{size}</span>.
        </p>
      ) : null}
      {scannable ? (
        <Dialog open={scanning} onClose={() => setScanning(false)} title="See it on your wall">
          <div className="flex flex-col items-center gap-6 px-8 py-10 text-center">
            <div className="absolute right-4 top-4">
              <CloseButton onClick={() => setScanning(false)} />
            </div>
            <p className="museum-label">On your wall</p>
            <h2 className="font-display text-3xl font-light text-bone">Scan it with your phone</h2>
            <div
              role="img"
              aria-label={`Code for the page of “${title}”`}
              className="h-48 w-48 overflow-hidden rounded-sm bg-bone [&>svg]:h-full [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: code ?? "" }}
            />
            <p className="max-w-xs text-sm font-light leading-relaxed text-bone/65">
              Then press “See it on your wall” there. “{title}” hangs in your room at its true size, <span className="whitespace-nowrap">{size}</span>.
            </p>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
