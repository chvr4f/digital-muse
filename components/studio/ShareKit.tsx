"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { paperQr, screenQr } from "@/lib/qr";
import { museumDomain } from "@/lib/slug";
import CopyLink from "@/components/ui/CopyLink";
import { OpenSwitch } from "./OpenDoors";
import { ListedSwitch } from "./SavedSwitch";
import { Panel, SectionTitle, fieldLabel, selectClass, textButton } from "./ui";

/** The side of the PNG, in pixels: sharp on a poster at 15 cm. */
const PNG_SIDE = 2048;

function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // after the browser has taken the file
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** The code drawn as a PNG, for programs that don't take SVG. */
async function toPng(svg: string): Promise<Blob | null> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PNG_SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, PNG_SIDE, PNG_SIDE);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/** Text going into an HTML attribute. */
const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export default function ShareKit({
  name,
  slug,
  url,
  published,
  listed,
  gaps,
  rooms,
}: {
  name: string;
  slug: string;
  url: string;
  published: boolean;
  /** Appears on the Now Showing page. */
  listed: boolean;
  gaps: string[];
  rooms: { id: string; name: string; pieces: number; show: string | null }[];
}) {
  const qr = useMemo(() => screenQr(url), [url]);
  const [room, setRoom] = useState(rooms.find((r) => r.pieces)?.id ?? rooms[0]?.id ?? "");
  const [failed, setFailed] = useState(false);
  const embed = `<iframe src="${url}" title="${attribute(name)}" loading="lazy" allow="fullscreen" style="width:100%;aspect-ratio:16/9;border:0"></iframe>`;

  const png = async () => {
    const blob = await toPng(paperQr(url)).catch(() => null);
    setFailed(!blob);
    if (blob) save(blob, `${slug}-qr.png`);
  };

  return (
    <>
      <Panel>
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="flex min-w-0 flex-col gap-6">
            <OpenSwitch published={published} gaps={gaps} />
            <ListedSwitch on={listed} />
            <div className="flex flex-col gap-3">
              <h2 className="font-display text-3xl font-light text-bone">{museumDomain(slug)}</h2>
              <a href={url} target="_blank" rel="noreferrer" className="nav-link self-start break-all text-sm font-light text-bone/70 hover:text-bone">
                {url}
              </a>
            </div>
            <CopyLink url={url} className="btn-primary btn-compact self-start" />
          </div>
          <div className="flex flex-col items-center gap-4">
            <div
              role="img"
              aria-label={`QR code for ${url}`}
              className="w-44 overflow-hidden rounded-sm [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
            <p className="flex items-center gap-5 text-[0.75rem] uppercase tracking-[0.3em] text-bone/45">
              Save as
              <button type="button" onClick={() => save(new Blob([paperQr(url)], { type: "image/svg+xml" }), `${slug}-qr.svg`)} aria-label="Save the QR code as SVG" className={textButton}>
                SVG
              </button>
              <button type="button" onClick={png} aria-label="Save the QR code as PNG" className={textButton}>
                PNG
              </button>
            </p>
            <p role="status" className="text-xs font-light text-ember empty:hidden">
              {failed ? "Couldn't draw the PNG. The SVG prints just as well." : ""}
            </p>
          </div>
        </div>
      </Panel>

      <Panel>
        <SectionTitle>To print</SectionTitle>
        {rooms.length > 1 ? (
          <label className="mb-7 flex max-w-sm flex-col gap-2">
            <span className={fieldLabel}>For</span>
            <select value={room} onChange={(e) => setRoom(e.target.value)} className={selectClass}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id} className="bg-ink">
                  {r.name}
                  {r.show ? ` (${r.show})` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              sheet: "poster",
              title: "A poster",
              text: "One page with the exhibition's name, its dates, a picture and the code to scan. For a window, a door or a café wall.",
            },
            {
              sheet: "labels",
              title: "Wall labels",
              text: "A label for every piece in the room, each with a code that opens its story. For hanging the same show on a real wall.",
            },
          ].map((s) => (
            <div key={s.sheet} className="flex flex-col gap-4 rounded-sm border border-bone/10 p-6">
              <h3 className="font-display text-2xl font-light text-bone">{s.title}</h3>
              <p className="text-sm font-light leading-relaxed text-bone/55">{s.text}</p>
              <Link href={`/studio/share/print?sheet=${s.sheet}&room=${room}`} className="btn-ghost btn-compact mt-auto self-start">
                {s.sheet === "poster" ? "Open the poster" : "Open the labels"}
              </Link>
            </div>
          ))}
        </div>
        {published ? null : <p className="mt-5 text-xs font-light text-bone/50">Open the museum before you hang these: the codes lead to it.</p>}
      </Panel>

      <Panel>
        <SectionTitle>On your own site</SectionTitle>
        <p className="max-w-xl text-sm font-light leading-relaxed text-bone/55">
          Paste this where the museum should go: a page on your site, a blog post, a portfolio. Most site builders take it in an
          “embed” or “HTML” block. {published ? "" : "It shows once the museum is open."}
        </p>
        <pre tabIndex={0} aria-label="Embed code" className="mt-5 overflow-x-auto whitespace-pre-wrap break-all rounded-sm border border-bone/10 bg-ink/60 p-4 text-xs leading-relaxed text-bone/75">
          <code>{embed}</code>
        </pre>
        <CopyLink url={embed} className="btn-ghost btn-compact mt-5">
          Copy the code
        </CopyLink>
      </Panel>
    </>
  );
}
