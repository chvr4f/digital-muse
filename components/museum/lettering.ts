/**
 * Wall lettering drawn on a canvas in the site's own faces (Cormorant and
 * Inter, as loaded by next/font), for use as a texture in the museum.
 */

export type Fonts = { display: string; sans: string };

export type LetterLine = {
  text: string;
  font: "display" | "sans";
  /** Font size in metres on the wall. */
  size: number;
  /** Smallest the line may shrink to so it fits the width; past that it's cut short with an ellipsis. */
  min?: number;
  weight?: number;
  italic?: boolean;
  /** Letter spacing as a share of the size (0.4 = 0.4em). */
  tracking?: number;
  upper?: boolean;
  color: string;
  /** Space above the line, in metres. */
  gap?: number;
};

/** Texture pixels per metre of wall: sharp from a couple of metres away. */
const PPM = 240;
const MAX_PX = 4096;

let fontsReady: Promise<Fonts> | null = null;

/** The two faces, once the browser has them (canvas text doesn't wait for web fonts by itself). */
export function loadFonts(): Promise<Fonts> {
  fontsReady ??= (async () => {
    const css = getComputedStyle(document.documentElement);
    const display = css.getPropertyValue("--font-cormorant").trim() || "Georgia, serif";
    const sans = css.getPropertyValue("--font-inter").trim() || "system-ui, sans-serif";
    await Promise.all(
      [`300 64px ${display}`, `400 64px ${display}`, `italic 400 64px ${display}`, `500 32px ${sans}`].map((font) =>
        document.fonts.load(font).catch(() => []),
      ),
    );
    return { display, sans };
  })();
  return fontsReady;
}

function fontFor(line: LetterLine, fonts: Fonts, px: number) {
  const family = line.font === "display" ? fonts.display : fonts.sans;
  return `${line.italic ? "italic " : ""}${line.weight ?? 400} ${px}px ${family}`;
}

/** Width of a line, drawing letter by letter when it's spaced out (canvas letterSpacing isn't everywhere yet). */
function measure(ctx: CanvasRenderingContext2D, text: string, spacing: number) {
  if (!spacing) return ctx.measureText(text).width;
  let width = 0;
  for (const ch of text) width += ctx.measureText(ch).width;
  return width + spacing * Math.max(0, [...text].length - 1);
}

function draw(ctx: CanvasRenderingContext2D, text: string, centreX: number, y: number, spacing: number) {
  if (!spacing) {
    ctx.textAlign = "center";
    ctx.fillText(text, centreX, y);
    return;
  }
  ctx.textAlign = "left";
  let x = centreX - measure(ctx, text, spacing) / 2;
  for (const ch of text) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + spacing;
  }
}

/**
 * Lays the lines out centred, one under the other, shrinking (then shortening)
 * any that would run wider than `width` metres. Returns the canvas and its
 * height in metres. `ppm`: texture pixels per metre (small print read up close needs more).
 */
export function drawLettering(lines: LetterLine[], width: number, fonts: Fonts, ppm = PPM) {
  const scale = Math.min(ppm, MAX_PX / width);
  const probe = document.createElement("canvas").getContext("2d")!;

  // fit each line first, to know the block's height
  const fitted = lines
    .filter((line) => line.text.trim())
    .map((line) => {
      let text = line.upper ? line.text.toUpperCase() : line.text;
      let size = line.size;
      const spacingAt = (s: number) => (line.tracking ?? 0) * s * scale;
      probe.font = fontFor(line, fonts, size * scale);
      const natural = measure(probe, text, spacingAt(size)) / scale;
      if (natural > width) {
        size = Math.max(line.min ?? size * 0.6, (size * width) / natural);
        probe.font = fontFor(line, fonts, size * scale);
        while ([...text].length > 1 && measure(probe, text, spacingAt(size)) / scale > width) {
          text = [...text].slice(0, -2).join("").trimEnd() + "…";
        }
      }
      return { line, text, size, spacing: spacingAt(size) };
    });

  const height = fitted.reduce((h, f, i) => h + (i ? (f.line.gap ?? 0) : 0) + f.size * 1.25, 0.04);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.min(MAX_PX, Math.ceil(height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  let y = 0.02;
  fitted.forEach((f, i) => {
    if (i) y += f.line.gap ?? 0;
    // baseline about four fifths down the line box
    const baseline = (y + f.size * 1.0) * scale;
    ctx.font = fontFor(f.line, fonts, f.size * scale);
    ctx.fillStyle = f.line.color;
    draw(ctx, f.text, canvas.width / 2, baseline, f.spacing);
    y += f.size * 1.25;
  });

  return { canvas, height };
}
