"use client";

import { useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { removeArtwork } from "@/app/onboarding/actions";
import { MAX_FILE_BYTES, type UploadItem } from "@/lib/upload";
import { FormNotice, textLink } from "@/components/auth/fields";
import Icon from "@/components/ui/Icon";
import { backButton, LIMIT_MESSAGE, ProgressLine, StepActions, StepHeader, Thumb } from "./ui";
import type { StepProps } from "./Wizard";

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif";

function isImage(file: File) {
  return file.type.startsWith("image/") || /\.(heic|heif|avif)$/i.test(file.name);
}

function statusLabel(item: UploadItem) {
  switch (item.status) {
    case "queued":
      return "Waiting…";
    case "preparing":
      return "Preparing…";
    case "uploading":
      return `Uploading ${Math.round(item.progress * 100)}%`;
    case "saving":
      return "Hanging up…";
    default:
      return "";
  }
}

export default function StepUpload({ data, artworks, setArtworks, queue, go, busy }: StepProps) {
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const pending = items.filter((it) => it.status !== "error").length;
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const limit = data.artworkLimit;
  const room = limit === null ? Infinity : Math.max(0, limit - artworks.length - pending);
  const full = room === 0;

  const addFiles = (list: FileList | File[]) => {
    const all = Array.from(list);
    const images = all.filter(isImage);
    const tooBig = images.filter((f) => f.size > MAX_FILE_BYTES);
    const usable = images.filter((f) => f.size <= MAX_FILE_BYTES);
    const accepted = usable.slice(0, room === Infinity ? usable.length : room);
    const overLimit = usable.length - accepted.length;

    const notes: string[] = [];
    if (all.length > images.length) notes.push(`${all.length - images.length} file${all.length - images.length === 1 ? " isn't an image" : "s aren't images"}, so we left ${all.length - images.length === 1 ? "it" : "them"} out.`);
    if (tooBig.length) notes.push(`${tooBig.length} file${tooBig.length === 1 ? " is" : "s are"} over 60 MB.`);
    if (overLimit > 0) {
      setNotice({
        text: `${LIMIT_MESSAGE} ${overLimit} piece${overLimit === 1 ? "" : "s"} didn't fit.${notes.length ? " " + notes.join(" ") : ""}`,
        upgrade: true,
      });
    } else {
      setNotice(notes.length ? { text: notes.join(" ") } : null);
    }
    if (accepted.length) queue.add(accepted);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  const remove = async (id: string) => {
    setRemoving(id);
    const result = await removeArtwork(id).finally(() => setRemoving(null));
    if (result.ok) {
      setArtworks((prev) => prev.filter((a) => a.id !== id));
      setNotice(null);
    } else setNotice({ text: result.error });
  };

  // a plan-limit refusal from the server shows the same upgrade note
  const limitHit = items.some((it) => it.error === LIMIT_MESSAGE);
  const empty = artworks.length === 0 && items.length === 0;

  return (
    <div className="flex flex-1 flex-col">
      <StepHeader
        title="Bring in your work."
        lede="Drop in photographs of your pieces. They upload in the background, so you can keep going while they arrive."
      />

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current++;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current--;
          if (dragDepth.current <= 0) setDragging(false);
        }}
        onDrop={onDrop}
        className={`mt-10 flex w-full flex-col items-center gap-3 rounded-md border border-dashed px-6 text-center transition-colors duration-300 ${artworks.length + items.length ? "py-8" : "py-14 md:py-20"} ${
          dragging ? "border-gilt bg-gilt/8" : "border-bone/25 bg-plaque"
        } ${full ? "opacity-60" : ""}`}
      >
        <Icon name="upload" className="h-7 w-7 text-gilt" />
        <p className="font-display text-[1.75rem] leading-tight text-bone">
          {dragging ? (
            "Let go to upload."
          ) : (
            <>
              <span className="pointer-coarse:hidden">Drag your pieces here</span>
              <span className="pointer-fine:hidden">Choose your pieces</span>
            </>
          )}
        </p>
        <p className="text-ui text-ash">JPEG, PNG, WebP or HEIC · resized to 2400 px in your browser</p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={full}
          className={`${artworks.length ? "btn-ghost" : "btn-primary"} my-2 disabled:cursor-not-allowed disabled:opacity-50`}
        >
          Choose files
        </button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="text-ui text-ash lining-nums">
          {limit === null
            ? `${artworks.length} piece${artworks.length === 1 ? "" : "s"}`
            : `${artworks.length} of ${limit} pieces`}
          {pending ? ` · ${pending} on the way` : ""}
        </p>
      </div>

      <div className="mt-5 w-full" aria-live="polite">
        {notice || limitHit ? (
          <FormNotice tone={notice?.upgrade || limitHit ? "info" : "error"}>
            {notice?.text ?? `${LIMIT_MESSAGE} Remove a piece, or upgrade for more.`}
            {notice?.upgrade || limitHit ? (
              <>
                {" "}
                <Link href="/pricing" className={textLink}>
                  Become a Curator for unlimited rooms and artworks.
                </Link>
              </>
            ) : null}
          </FormNotice>
        ) : null}
      </div>

      {empty ? (
        <p className="pb-10 text-copy text-ash">Your walls are empty. Upload your first piece.</p>
      ) : (
        <ul className="mb-10 mt-3 grid w-full grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          <AnimatePresence initial={false}>
            {artworks.map((art) => (
              <motion.li
                key={art.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="group relative aspect-square overflow-hidden rounded-md bg-charcoal"
              >
                <Thumb src={art.thumb_url ?? art.image_url} alt={art.title ?? "Untitled"} className="h-full w-full object-contain p-3 pb-10" />
                <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 to-transparent px-3 pb-2 pt-8">
                  <p className="truncate text-note text-bone">{art.title ?? "Untitled"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(art.id)}
                  disabled={removing === art.id}
                  aria-label={`Remove ${art.title ?? "this piece"}`}
                  className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-ink/85 text-bone transition-opacity hover:text-ember focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-gilt disabled:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100"
                >
                  {removing === art.id ? "…" : <Icon name="close" className="h-4 w-4" />}
                </button>
              </motion.li>
            ))}
            {items.map((item) => (
              <motion.li
                key={item.key}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="relative aspect-square overflow-hidden rounded-md bg-charcoal"
              >
                {item.preview ? (
                  <Thumb src={item.preview} alt="" className={`h-full w-full object-cover ${item.status === "error" ? "opacity-40" : "opacity-70"}`} />
                ) : (
                  <div className="h-full w-full bg-bone/5 motion-safe:animate-pulse" />
                )}
                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-linear-to-t from-ink/95 to-transparent px-3 pb-3 pt-8">
                  <p className="truncate text-note text-ash">{item.name}</p>
                  {item.status === "error" ? (
                    <>
                      <p className="text-note leading-snug text-ember">{item.error}</p>
                      <div className="flex gap-4 text-ui">
                        {item.error !== LIMIT_MESSAGE && (
                          <button type="button" onClick={() => queue.retry(item.key)} className="text-gilt hover:text-bone">
                            Retry
                          </button>
                        )}
                        <button type="button" onClick={() => queue.dismiss(item.key)} className="text-ash hover:text-bone">
                          Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-ui text-ash">{statusLabel(item)}</p>
                      <ProgressLine value={item.status === "saving" ? 1 : item.progress} />
                    </>
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <StepActions
        note={
          pending && artworks.length ? (
            <p className="text-ui text-ash">You can go on: the rest keep uploading.</p>
          ) : null
        }
      >
        <button type="button" onClick={() => go(1)} disabled={busy} className={backButton}>
          Back
        </button>
        <button
          type="button"
          onClick={() => go(3)}
          disabled={busy || artworks.length === 0}
          className="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue
        </button>
      </StepActions>
    </div>
  );
}
