import { ImageResponse } from "next/og";

// Placeholder share image (og:image and twitter:image) for every page: the MUSE
// wordmark on the site's ink-and-gilt palette. Rendered once at build time.

export const alt = "Muse — Your Art. Your Digital Museum.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#09090b";
const BONE = "#ece7dd";
const GILT = "#bd9160";

const WORDMARK = "MUSE";
const TAGLINE = "Your Art.";
const TAGLINE_ITALIC = "Your Digital Museum.";

const WORDMARK_SIZE = 168;
// The nav's tracking (0.32em). Letter spacing also trails the last letter, so the
// wordmark is padded by the same amount on the left to stay centred.
const WORDMARK_TRACKING = Math.round(WORDMARK_SIZE * 0.32);

/**
 * Cormorant Garamond (the site's display face) from Google Fonts, cut down to the
 * characters drawn here. Null if it can't be fetched: the image then falls back to
 * the default font instead of failing the build.
 */
async function cormorant(style: "normal" | "italic", text: string): Promise<ArrayBuffer | null> {
  const axis = style === "italic" ? "ital,wght@1,400" : "wght@400";
  const query = `family=Cormorant+Garamond:${axis}&text=${encodeURIComponent(text)}`;
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { cache: "force-cache" }).then((r) =>
      r.text(),
    );
    const file = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!file) return null;
    return await fetch(file, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export default async function Image() {
  const [roman, italic] = await Promise.all([
    cormorant("normal", WORDMARK + TAGLINE),
    cormorant("italic", TAGLINE_ITALIC),
  ]);
  const fonts = [
    roman && { name: "Cormorant", data: roman, weight: 400 as const, style: "normal" as const },
    italic && { name: "Cormorant", data: italic, weight: 400 as const, style: "italic" as const },
  ].filter((font) => !!font);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: INK,
          // the .skylight glow from globals.css: warm light from above, a faint gilt floor
          backgroundImage:
            "radial-gradient(ellipse 60% 55% at 50% -5%, rgba(255, 228, 175, 0.16), transparent 70%), radial-gradient(ellipse 80% 60% at 50% 110%, rgba(201, 169, 110, 0.08), transparent 70%)",
          fontFamily: "Cormorant",
          color: BONE,
        }}
      >
        {/* thin gilt frame, like a museum mat */}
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
            fontSize: WORDMARK_SIZE,
            letterSpacing: WORDMARK_TRACKING,
            paddingLeft: WORDMARK_TRACKING,
            lineHeight: 1,
          }}
        >
          {WORDMARK}
        </div>
        <div
          style={{
            width: 280,
            height: 2,
            marginTop: 44,
            marginBottom: 40,
            backgroundImage: `linear-gradient(90deg, transparent, ${GILT}, transparent)`,
          }}
        />
        <div style={{ display: "flex", fontSize: 50, lineHeight: 1.1 }}>
          <span>{TAGLINE}</span>
          <span style={{ fontStyle: "italic", marginLeft: 14, opacity: 0.9 }}>{TAGLINE_ITALIC}</span>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
