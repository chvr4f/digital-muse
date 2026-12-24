import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { museumDomain } from "@/lib/slug";
import { OG_COLORS, cormorantFonts } from "@/lib/og";
import { getPublicMuseum } from "./data";

// Each museum's share image: its name and artist over a view of its room style.
// Read per request (with the visitor's session), so a museum that closes stops
// sharing at once.

export const alt = "A museum on Muse";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { ink: INK, bone: BONE, gilt: GILT } = OG_COLORS;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const museum = await getPublicMuseum(slug);
  // crawlers have no session, so a closed museum is never drawn for them
  if (!museum || museum.preview) return new Response("Not found", { status: 404 });

  const domain = museumDomain(museum.slug);
  const works = museum.rooms.reduce((n, r) => n + r.pieces.length, 0);
  const rooms = museum.rooms.length;
  const facts = `${rooms} ${rooms === 1 ? "room" : "rooms"} · ${works} ${works === 1 ? "work" : "works"}`;
  // a museum shown under its artist's own name (it has no real one yet) doesn't say it twice
  const byline = museum.name === museum.artist.name ? "Walk through in 3D" : `by ${museum.artist.name}`;

  const [fonts, backdrop] = await Promise.all([
    cormorantFonts(`A MUSEUM ON MUSE${museum.name}${domain}${facts}MUSE`, byline),
    readFile(join(process.cwd(), "public", "rooms", `${museum.style}.jpg`), "base64").catch(() => null),
  ]);
  // long names step down so they stay on two lines
  const nameSize = museum.name.length > 28 ? 64 : museum.name.length > 16 ? 82 : 100;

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
        {backdrop ? (
          <img
            src={`data:image/jpeg;base64,${backdrop}`}
            alt=""
            width={1200}
            height={630}
            style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }}
          />
        ) : null}
        {/* the room fades into ink on the left, where the words go */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage: `linear-gradient(90deg, ${INK} 0%, rgba(9, 9, 11, 0.92) 38%, rgba(9, 9, 11, 0.45) 72%, rgba(9, 9, 11, 0.2) 100%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 28,
            left: 28,
            right: 28,
            bottom: 28,
            border: "2px solid rgba(189, 145, 96, 0.35)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "0 96px",
            width: 820,
            height: "100%",
          }}
        >
          <div style={{ fontSize: 22, letterSpacing: 7, color: GILT }}>A MUSEUM ON MUSE</div>
          <div style={{ fontSize: nameSize, lineHeight: 1.02, marginTop: 26 }}>{museum.name}</div>
          <div style={{ fontSize: 40, fontStyle: "italic", marginTop: 18, opacity: 0.85 }}>{byline}</div>
          <div
            style={{
              width: 200,
              height: 2,
              marginTop: 40,
              marginBottom: 30,
              backgroundImage: `linear-gradient(90deg, ${GILT}, transparent)`,
            }}
          />
          <div style={{ display: "flex", fontSize: 26, opacity: 0.7 }}>
            <span>{domain}</span>
            <span style={{ marginLeft: 22, color: GILT }}>{facts}</span>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            right: 72,
            bottom: 60,
            fontSize: 30,
            letterSpacing: 10,
            opacity: 0.85,
          }}
        >
          MUSE
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
