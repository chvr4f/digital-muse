"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ARTWORKS, getArtworkCanvas } from "@/lib/artworks";
import { PAINTING_IMAGES, imageUrl } from "@/lib/customModels";
import { DEMO_PATH } from "@/lib/demo";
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
          {/* the wall holds museum works shown as examples, not stock for sale */}
          <span className="text-sm text-bone/70">An example from a museum collection, not for sale.</span>
          <Link
            href={DEMO_PATH}
            className="nav-link text-[0.8125rem] uppercase tracking-[0.16em] text-[#d9ba8c] transition-colors duration-300 hover:text-bone"
          >
            Walk the demo museum
          </Link>
        </>
      ),
    };
  }, [artworkId]);

  return <ArtworkViewer piece={piece} onClose={onClose} />;
}
