import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OG_COLORS, cormorantFonts } from "@/lib/og";

// Share image (og:image and twitter:image) for every page without one of its own:
// the landing page's first line in front of its first room. Drawn once, at build time.

export const alt = "Build the museum your work deserves. A statue under a skylight, in a dark hall.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { ink: INK, bone: BONE } = OG_COLORS;

const LINE = "Build the museum";
const LINE_ITALIC = "your work deserves.";

export default async function Image() {
  const [fonts, view] = await Promise.all([
    cormorantFonts(`MUSE${LINE}`, LINE_ITALIC),
    readFile(join(process.cwd(), "public", "stills", "entrance.jpg"), "base64"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: INK,
          fontFamily: "Cormorant",
          color: BONE,
        }}
      >
        <img
          src={`data:image/jpeg;base64,${view}`}
          alt=""
          width={1200}
          height={630}
          style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630 }}
        />
        {/* the hall goes dark on the left, where the words are */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage: "linear-gradient(90deg, rgba(9, 9, 11, 0.94) 0%, rgba(9, 9, 11, 0.8) 40%, rgba(9, 9, 11, 0) 66%)",
          }}
        />
        <div style={{ position: "absolute", top: 60, left: 72, fontSize: 44, letterSpacing: 14 }}>MUSE</div>
        <div
          style={{
            position: "absolute",
            left: 72,
            bottom: 62,
            display: "flex",
            flexDirection: "column",
            fontSize: 92,
            lineHeight: 1.02,
          }}
        >
          <span>{LINE}</span>
          <span style={{ fontStyle: "italic" }}>{LINE_ITALIC}</span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
