"use client";

import { useMemo } from "react";
import { ARTWORKS, getArtworkCanvas } from "@/lib/artworks";
import { PAINTING_IMAGES, imageUrl } from "@/lib/customModels";
import ArtworkViewer, { type ViewerPiece } from "./ArtworkViewer";

/** The landing page's paintings in the viewing room, with their demo wall text. */
export default function ArtworkModal({
  artworkId,
  onClose,
}: {
  artworkId: number | null;
  onClose: () => void;
}) {
  const piece = useMemo<ViewerPiece | null>(() => {
    if (artworkId === null) return null;
    const base = ARTWORKS[artworkId];
    if (!base) return null;
    const custom = PAINTING_IMAGES[artworkId];
    // merge: uploaded image + its wall text overrides the procedural defaults
    const art = {
      ...base,
      title: custom?.title ?? base.title,
      artist: custom?.artist ?? base.artist,
      year: custom?.year ?? base.year,
      medium: custom?.medium ?? base.medium,
      story: custom?.story ?? base.story,
    };
    return {
      key: artworkId,
      src: custom ? imageUrl(custom.file) : getArtworkCanvas(artworkId).toDataURL("image/jpeg", 0.92),
      title: art.title,
      kicker: `${art.artist} — ${art.year}`,
      medium: art.medium,
      story: art.story,
      actions: (
        <>
          {/* TODO: point at the real acquisition flow. Until then a bare "#" would throw the page
              back to the top behind the viewer, so the click is held. */}
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            className="inline-block border-b border-gilt/50 pb-1 text-[0.6875rem] uppercase tracking-[0.3em] text-gilt transition-colors duration-300 hover:border-gilt"
          >
            Acquire this piece
          </a>
          {/* the wall holds public-domain museum works shown as examples, not stock for sale */}
          <span className="rounded-full border border-bone/15 px-3 py-1 text-[0.5625rem] uppercase tracking-[0.28em] text-bone/50">
            Demo piece
          </span>
        </>
      ),
    };
  }, [artworkId]);

  return <ArtworkViewer piece={piece} onClose={onClose} />;
}
