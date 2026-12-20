"use client";

import { useState } from "react";
import Dialog, { CloseButton } from "./Dialog";
import { PAINTING_IMAGES, imageUrl } from "@/lib/customModels";
import { WALL_WORKS } from "@/lib/artworks";
import { world } from "@/lib/world";

/**
 * The paintings on The Work's wall as a list, like the one in members' museums:
 * the way to open them without pointing at the 3D.
 */
export default function WallWorks() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="btn-ghost btn-compact">
        List the works
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Works on this wall" variant="drawer" className="overscroll-contain">
        <div data-lenis-prevent className="flex flex-col">
          <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-bone/10 bg-[#0e0d0c] px-6 py-5">
            <div>
              <p className="museum-label">The Work</p>
              <h2 className="mt-2 font-display text-2xl font-light text-bone">On this wall</h2>
            </div>
            <CloseButton onClick={() => setOpen(false)} />
          </div>
          <ul className="flex flex-col gap-1 p-4">
            {WALL_WORKS.map((id) => {
              const work = PAINTING_IMAGES[id];
              if (!work) return null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      world.openArtwork?.(id);
                    }}
                    className="flex w-full items-center gap-4 rounded-sm p-2 text-left transition-colors hover:bg-bone/5 focus-visible:outline-2 focus-visible:outline-gilt"
                  >
                    <span className="h-16 w-16 shrink-0 overflow-hidden rounded-[2px] bg-charcoal">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl(work.file)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-lg leading-snug text-bone">{work.title}</span>
                      <span className="block text-sm text-bone/70">{[work.artist, work.year].filter(Boolean).join(", ")}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </Dialog>
    </>
  );
}
