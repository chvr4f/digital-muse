import { createClient } from "@/lib/supabase/client";
import { supabaseEnv } from "@/lib/supabase/env";

/** Longest side of the stored image, and of its thumbnail. */
export const MAX_IMAGE = 2400;
export const MAX_THUMB = 640;
/** Larger originals are refused before any work is done. */
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
const CONCURRENCY = 3;

type Encoded = { blob: Blob; ext: "webp" | "jpg" };

export type PreparedImage = {
  full: Encoded;
  thumb: Encoded;
  width: number;
  height: number;
  /** Up to five dominant colours, as #rrggbb. */
  palette: string[];
};

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // honours the EXIF orientation, so phone photos stand the right way up
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function sizeOf(source: ImageBitmap | HTMLImageElement) {
  return source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

/** WebP where the browser can write it; Safari writes JPEG instead. */
async function encode(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Encoded> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("encode");
  return { blob: jpeg, ext: "jpg" };
}

/** The few colours that cover most of the picture, most common first. */
function extractPalette(source: CanvasImageSource): string[] {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  // 4 bits per channel: 4096 buckets, each remembering its average colour
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const b = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    b.n++;
    b.r += data[i];
    b.g += data[i + 1];
    b.b += data[i + 2];
    buckets.set(key, b);
  }

  const picked: [number, number, number][] = [];
  for (const b of [...buckets.values()].sort((x, y) => y.n - x.n)) {
    const c: [number, number, number] = [b.r / b.n, b.g / b.n, b.b / b.n];
    // skip colours too close to one already chosen
    if (picked.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 48)) continue;
    picked.push(c);
    if (picked.length === 5) break;
  }
  return picked.map((c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`);
}

/** Resizes to at most MAX_IMAGE, makes the thumbnail and reads the palette, all in the browser. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const source = await decode(file);
  try {
    const { width, height } = sizeOf(source);
    if (!width || !height) throw new Error("empty");
    const scale = Math.min(1, MAX_IMAGE / Math.max(width, height));
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    const tScale = Math.min(1, MAX_THUMB / Math.max(width, height));
    const full = await encode(source, w, h, 0.88);
    const thumb = await encode(source, Math.round(width * tScale), Math.round(height * tScale), 0.82);
    return { full, thumb, width: w, height: h, palette: extractPalette(source) };
  } finally {
    if (!(source instanceof HTMLImageElement)) source.close();
  }
}

/**
 * Uploads one file into a bucket (the artworks, unless told otherwise) with
 * XMLHttpRequest, which (unlike fetch) reports upload progress.
 */
export async function uploadObject(
  path: string,
  blob: Blob,
  onProgress: (loaded: number) => void,
  signal?: AbortSignal,
  bucket: "artworks" | "audio" = "artworks",
): Promise<void> {
  const { url, key } = supabaseEnv();
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("signed_out");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${url}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Content-Type", blob.type);
    // names are unique, so the file never changes: cache it for a year
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("aborted", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(blob);
  });
}

/** Words that stay lower case inside a title. */
const MINOR = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "nor", "of", "on", "or", "the", "to", "with"]);

/**
 * A readable title from a file's name: "001-forest-city.png" → "Forest City".
 * Drops the extension, leading numbers and copy marks ("(1)", "copy", "@2x"),
 * turns - _ . into spaces and title-cases the words (small words stay small,
 * and words with capitals of their own, like "NYC", are kept). Camera names
 * such as "IMG_2041.jpg" say nothing, so they give no title.
 */
export function titleFromFileName(name: string): string | undefined {
  const base = name
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/@\dx$/i, "")
    .replace(/[\s_-]*(\(\d+\)|copy( \d+)?)$/i, "")
    .replace(/[-_.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/^(img|dsc|dscf|dscn|pxl|mvimg|photo|image|screenshot|screen shot|scan|untitled)(\b|(?=\d))/i.test(base)) return undefined;
  const words = base.replace(/^[#\d\s]+(?=\D)/, "").split(" ").filter(Boolean);
  if (!words.length || words.every((w) => /^\d+$/.test(w))) return undefined;
  const title = words
    .map((w, i) => {
      if (/[A-Z]/.test(w.slice(1)) || /\d/.test(w)) return w;
      const lower = w.toLowerCase();
      return i > 0 && MINOR.has(lower) ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
  return title.slice(0, 200);
}

// ———————————————————————————— the upload queue ————————————————————————————

export type UploadStatus = "queued" | "preparing" | "uploading" | "saving" | "done" | "error";

export type UploadItem = {
  key: string;
  name: string;
  /** Local preview while the real thumbnail is on its way. */
  preview: string | null;
  status: UploadStatus;
  /** 0..1 while uploading. */
  progress: number;
  error?: string;
  /** Set once saved. */
  artworkId?: string;
};

/** What the server needs to record an uploaded artwork. */
export type UploadedArtwork = {
  id: string;
  ext: "webp" | "jpg";
  thumbExt: "webp" | "jpg";
  width: number;
  height: number;
  title?: string;
  palette: string[];
};

type SaveResult = { ok: true; artworkId: string } | { ok: false; error: string; stop?: boolean };

/**
 * Uploads run here, outside React, so moving between onboarding steps doesn't
 * stop them. `save` records each finished upload (a Server Action).
 */
export function createUploadQueue(userId: string, save: (artwork: UploadedArtwork) => Promise<SaveResult>) {
  let items: UploadItem[] = [];
  const files = new Map<string, File>();
  const listeners = new Set<() => void>();
  let running = 0;

  const emit = () => listeners.forEach((l) => l());
  const update = (key: string, patch: Partial<UploadItem>) => {
    items = items.map((it) => (it.key === key ? { ...it, ...patch } : it));
    emit();
  };

  async function run(key: string) {
    const file = files.get(key);
    if (!file) return;
    running++;
    try {
      update(key, { status: "preparing", progress: 0, error: undefined });
      let prepared: PreparedImage;
      try {
        prepared = await prepareImage(file);
      } catch {
        update(key, { status: "error", error: "This file couldn't be read. Try a JPEG or PNG." });
        return;
      }
      update(key, { preview: URL.createObjectURL(prepared.thumb.blob), status: "uploading" });

      const id = crypto.randomUUID();
      const total = prepared.full.blob.size + prepared.thumb.blob.size;
      let thumbDone = 0;
      try {
        await uploadObject(`${userId}/${id}-thumb.${prepared.thumb.ext}`, prepared.thumb.blob, (n) =>
          update(key, { progress: n / total }),
        );
        thumbDone = prepared.thumb.blob.size;
        await uploadObject(`${userId}/${id}.${prepared.full.ext}`, prepared.full.blob, (n) =>
          update(key, { progress: (thumbDone + n) / total }),
        );
      } catch (err) {
        const signedOut = err instanceof Error && err.message === "signed_out";
        update(key, {
          status: "error",
          error: signedOut ? "Your session ended. Sign in again, then retry." : "The upload didn't finish. Retry?",
        });
        return;
      }

      update(key, { status: "saving", progress: 1 });
      const result = await save({
        id,
        ext: prepared.full.ext,
        thumbExt: prepared.thumb.ext,
        width: prepared.width,
        height: prepared.height,
        title: titleFromFileName(file.name),
        palette: prepared.palette,
      }).catch(() => ({ ok: false, error: "Couldn't save this piece. Retry?" }) as SaveResult);

      if (result.ok) {
        // the saved artwork takes its place in the gallery: forget the upload
        files.delete(key);
        const item = items.find((it) => it.key === key);
        if (item?.preview) URL.revokeObjectURL(item.preview);
        items = items.filter((it) => it.key !== key);
        emit();
      } else {
        update(key, { status: "error", error: result.error });
        // over the plan's limit: nothing else in the queue can fit either
        if (result.stop) {
          for (const it of items) if (it.status === "queued") update(it.key, { status: "error", error: result.error });
        }
      }
    } finally {
      running--;
      pump();
    }
  }

  function pump() {
    while (running < CONCURRENCY) {
      const next = items.find((it) => it.status === "queued");
      if (!next) return;
      // claim it now so the loop doesn't pick it twice
      items = items.map((it) => (it.key === next.key ? { ...it, status: "preparing" as const } : it));
      void run(next.key);
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => items,
    /** Files still on their way (not done, not failed). */
    pending: () => items.filter((it) => it.status !== "done" && it.status !== "error").length,
    add(list: File[]) {
      const added: UploadItem[] = list.map((file) => {
        const key = crypto.randomUUID();
        files.set(key, file);
        return { key, name: file.name, preview: null, status: "queued", progress: 0 };
      });
      items = [...items, ...added];
      emit();
      pump();
    },
    /** Put a failed file back in line. */
    retry(key: string) {
      if (!files.has(key)) return;
      update(key, { status: "queued", progress: 0, error: undefined });
      pump();
    },
    /** Forget a failed or finished file. */
    dismiss(key: string) {
      const item = items.find((it) => it.key === key);
      if (item?.preview) URL.revokeObjectURL(item.preview);
      files.delete(key);
      items = items.filter((it) => it.key !== key);
      emit();
    },
  };
}

export type UploadQueue = ReturnType<typeof createUploadQueue>;
