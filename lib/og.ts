import "server-only";

/**
 * Cormorant Garamond (the site's display face) from Google Fonts, cut down to the
 * characters drawn. Null if it can't be fetched: the image then falls back to the
 * default font instead of failing.
 */
export async function cormorant(style: "normal" | "italic", text: string): Promise<ArrayBuffer | null> {
  const axis = style === "italic" ? "ital,wght@1,400" : "wght@400";
  const chars = [...new Set(text)].join("");
  const query = `family=Cormorant+Garamond:${axis}&text=${encodeURIComponent(chars)}`;
  try {
    const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { cache: "force-cache" }).then((r) => r.text());
    const file = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!file) return null;
    return await fetch(file, { cache: "force-cache" }).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

/** Both cuts, ready for ImageResponse's `fonts`. */
export async function cormorantFonts(roman: string, italic: string) {
  const [r, i] = await Promise.all([cormorant("normal", roman), cormorant("italic", italic)]);
  return [
    r && { name: "Cormorant", data: r, weight: 400 as const, style: "normal" as const },
    i && { name: "Cormorant", data: i, weight: 400 as const, style: "italic" as const },
  ].filter((font) => !!font);
}

export const OG_COLORS = { ink: "#09090b", bone: "#ece7dd", gilt: "#bd9160" } as const;
