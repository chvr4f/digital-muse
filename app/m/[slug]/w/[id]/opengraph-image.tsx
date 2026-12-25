import { ImageResponse } from "next/og";
import { z } from "zod";
import { OG_COLORS, cormorantFonts } from "@/lib/og";
import { ogPicture } from "@/lib/ogPicture";
import { getPublicPiece } from "../../data";

// A work's share image: the picture itself, framed on ink, with its label beside it.

export const alt = "A work on show at a Muse museum";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { ink: INK, bone: BONE, gilt: GILT } = OG_COLORS;
const FRAME = { width: 620, height: 500 };

export default async function Image({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const found = z.uuid().safeParse(id).success ? await getPublicPiece(slug, id) : null;
  if (!found || found.museum.preview) return new Response("Not found", { status: 404 });
  const { museum, piece } = found;
  const title = piece.title || "Untitled";
  const line = [piece.medium, piece.year].filter(Boolean).join(", ");
  const by = `by ${museum.artist.name}`;
  const at = museum.name === museum.artist.name ? "MUSE" : museum.name;

  const scale = Math.min(FRAME.width / piece.aspect, FRAME.height);
  const picture = { width: Math.round(scale * piece.aspect), height: Math.round(scale) };
  const [fonts, image] = await Promise.all([
    cormorantFonts(`${title}${line}${at}MUSE…`, by),
    ogPicture(piece.url, picture.width, picture.height),
  ]);
  const textWidth = image ? 1200 - picture.width - 72 * 2 - 64 : 1200 - 72 * 2;
  const titleSize = title.length > 60 ? 38 : title.length > 28 ? 50 : 66;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 72px",
          backgroundColor: INK,
          color: BONE,
          fontFamily: "Cormorant",
        }}
      >
        {image ? (
          <img
            src={image}
            alt=""
            width={picture.width}
            height={picture.height}
            style={{ width: picture.width, height: picture.height, objectFit: "cover", border: "8px solid #181510" }}
          />
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", width: textWidth }}>
          <div style={{ fontSize: titleSize, lineHeight: 1.05 }}>{title.length > 110 ? `${title.slice(0, 107)}…` : title}</div>
          <div style={{ fontSize: 32, fontStyle: "italic", marginTop: 16, opacity: 0.85 }}>{by}</div>
          <div style={{ width: 120, height: 2, marginTop: 30, marginBottom: 24, backgroundImage: `linear-gradient(90deg, ${GILT}, transparent)` }} />
          {line ? <div style={{ fontSize: 24, opacity: 0.65 }}>{line}</div> : null}
          <div style={{ fontSize: 24, color: GILT, marginTop: 10 }}>{at}</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
