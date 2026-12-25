import "server-only";
import { supabaseEnv } from "@/lib/supabase/env";

const MOST_BYTES = 15 * 1024 * 1024;

/** Pictures come from our own storage; the test data's may sit on this machine. */
function isOurs(url: URL) {
  const storage = new URL(supabaseEnv().url);
  const local = (host: string) => host === "localhost" || host === "127.0.0.1";
  return url.origin === storage.origin || (local(storage.hostname) && local(url.hostname));
}

/**
 * A member's picture as a JPEG no larger than asked, for whatever can't read WebP, which is how
 * uploads are kept (share images, phones' AR viewers). Goes through sharp, installed with
 * Next.js. Null when it can't be had.
 */
export async function jpegOf(address: string, width: number, height: number, fit: "cover" | "inside"): Promise<Buffer | null> {
  try {
    const url = new URL(address);
    if (!isOurs(url)) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), redirect: "error" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > MOST_BYTES) return null;
    const { default: sharp } = await import("sharp");
    return await sharp(Buffer.from(await res.arrayBuffer()))
      .rotate()
      .resize(width, height, { fit, withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 84 })
      .toBuffer();
  } catch (error) {
    console.error("[picture]", error);
    return null;
  }
}

/** The same, inline and twice as sharp, for a share image; without it the image is drawn without the picture. */
export async function ogPicture(address: string, width: number, height: number): Promise<string | null> {
  const jpeg = await jpegOf(address, width * 2, height * 2, "cover");
  return jpeg && `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}
