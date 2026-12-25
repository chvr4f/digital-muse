import "server-only";

/** One image or recording a member just put in storage, before Muse links it to anything. */
export type Upload = {
  /** The storage bucket and the paths the server built (never the browser's). */
  bucket: "artworks" | "audio";
  paths: string[];
  kind: "artwork" | "avatar" | "audio";
  userId: string;
};

export type Screening = { ok: true } | { ok: false; error: string };

/**
 * The upload pipeline's safety check: every server action that links a freshly
 * uploaded file (a piece, an avatar, a recording) asks here first, and on a refusal removes
 * the files and tells the member why.
 *
 * Today it lets everything through: visitors' reports and the moderators' queue
 * (/admin/reports) are the only safety net.
 *
 * TODO(nsfw): screen images here before they go on show. Keep it free and
 * self-hosted (no paid service): for example an open NSFW classifier run in a
 * small worker that reads the file from storage by path. A plain yes/no is
 * enough; on "no", return { ok: false, error: "This image can't be shown on Muse." }.
 * Unsure results could be let through and reported to the queue instead.
 */
export async function screenUpload(upload: Upload): Promise<Screening> {
  void upload;
  return { ok: true };
}
