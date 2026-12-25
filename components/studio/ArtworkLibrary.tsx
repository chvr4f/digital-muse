"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addArtwork } from "@/app/onboarding/actions";
import { deleteArtworks } from "@/app/studio/actions";
import { SHOWS, SORTS, type Show, type Sort, type StudioArtwork, type StudioMember } from "@/app/studio/types";
import type { Currency } from "@/lib/money";
import { artworkLimitMessage } from "@/lib/plans";
import { needsSize, needsTitle } from "@/lib/readiness";
import { sizeLine, type Units } from "@/lib/units";
import { MAX_FILE_BYTES, createUploadQueue, type UploadItem } from "@/lib/upload";
import { FormNotice } from "@/components/auth/fields";
import ArtworkForm from "./ArtworkForm";
import Confirm from "./Confirm";
import LabelPieces from "./LabelPieces";
import Dialog from "@/components/ui/Dialog";
import AdmireMark from "@/components/museum/AdmireMark";
import Icon from "@/components/ui/Icon";
import { useUpgrade } from "./Upgrade";
import { Badge, EmptyState, PageHeader, ProgressLine, Thumb, fieldLabel, inputClass, selectClass, textButton } from "./ui";

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif";
type View = "grid" | "list";


export type LibraryInitial = {
  q: string;
  tag: string;
  view: View;
  sort: Sort;
  show: Show;
  edit: string | null;
  upload: boolean;
  /** Open the label step for the pieces visitors see without a title or size (from the checklist). */
  label: boolean;
};

const unlabelled = (a: StudioArtwork) => needsTitle(a.title) || needsSize(a);

const byNewest = (a: StudioArtwork, b: StudioArtwork) => b.created_at.localeCompare(a.created_at);
const ORDER: Record<Sort, (a: StudioArtwork, b: StudioArtwork) => number> = {
  newest: byNewest,
  oldest: (a, b) => a.created_at.localeCompare(b.created_at),
  admired: (a, b) => b.admire_count - a.admire_count || byNewest(a, b),
  // untitled pieces go last
  title: (a, b) => (a.title ? 0 : 1) - (b.title ? 0 : 1) || (a.title ?? "").localeCompare(b.title ?? "") || byNewest(a, b),
};

const admireText = (n: number) => `${n} ${n === 1 ? "admire" : "admires"}`;

const chip = (on: boolean) =>
  `flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt lg:min-h-9 ${
    on ? "bg-bone text-ink" : "bg-bone/6 text-ash hover:bg-bone/11 hover:text-bone"
  }`;

const isImage = (file: File) => file.type.startsWith("image/") || /\.(heic|heif|avif)$/i.test(file.name);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const hasDetails = (a: StudioArtwork) => Boolean(a.year || a.medium);

function meta(a: StudioArtwork) {
  return [a.year, a.medium].filter(Boolean).join(", ") || "No details yet";
}

/** Under this many pieces a search box and filters are only in the way: everything is on screen. */
const FILTERS_FROM = 12;

function uploadLabel(item: UploadItem) {
  switch (item.status) {
    case "queued":
      return "Waiting…";
    case "preparing":
      return "Preparing…";
    case "uploading":
      return `Uploading ${Math.round(item.progress * 100)}%`;
    case "saving":
      return "Saving…";
    default:
      return "";
  }
}

/** A freshly uploaded piece has no story, tags or price yet. */
function fromUpload(a: Awaited<ReturnType<typeof addArtwork>> & { ok: true }): StudioArtwork {
  return {
    ...a.artwork,
    story: null,
    tags: [],
    price: null,
    for_sale: false,
    sold_at: null,
    created_at: new Date().toISOString(),
    admire_count: 0,
    is_hidden: false,
    audio_url: null,
    audio_seconds: null,
    transcript: null,
  };
}

export default function ArtworkLibrary({
  artworks,
  hungIn,
  ai,
  currency,
  units,
  member,
  initial,
}: {
  artworks: StudioArtwork[];
  /** Room names each piece hangs in. */
  hungIn: Record<string, string[]>;
  /** AI suggestions are switched on. */
  ai: boolean;
  /** How the museum writes prices and sizes. */
  currency: Currency;
  units: Units;
  member: Pick<StudioMember, "userId" | "plan" | "artworkLimit">;
  initial: LibraryInitial;
}) {
  const upgrade = useUpgrade();
  const limitText = artworkLimitMessage(member.plan);
  const [list, setList] = useState(artworks);
  const [q, setQ] = useState(initial.q);
  const [tag, setTag] = useState(initial.tag);
  const [view, setView] = useState<View>(initial.view);
  const [sort, setSort] = useState<Sort>(initial.sort);
  const [show, setShow] = useState<Show>(initial.show);
  const [editing, setEditing] = useState<string | null>(
    initial.edit && artworks.some((a) => a.id === initial.edit) ? initial.edit : null,
  );
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "info" | "error"; upgrade?: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showDrop, setShowDrop] = useState(initial.upload);
  const input = useRef<HTMLInputElement>(null);
  /** The open editor holds changes nobody has saved. */
  const unsaved = useRef(false);
  const closeEditor = () => {
    if (unsaved.current && !window.confirm("Close without saving your changes?")) return;
    setEditing(null);
  };
  const dragDepth = useRef(0);
  /** The pieces in the label step, in order; null when it's closed. */
  const [labelling, setLabelling] = useState<string[] | null>(() => {
    if (!initial.label) return null;
    // the pieces on the walls first: those are what visitors see
    const onWalls = artworks.filter((a) => hungIn[a.id]?.length && unlabelled(a));
    const ids = (onWalls.length ? onWalls : artworks.filter(unlabelled)).map((a) => a.id);
    return ids.length ? ids : null;
  });
  /** Uploaded in this visit and not yet offered for labelling. */
  const [fresh, setFresh] = useState<string[]>([]);

  const [queue] = useState(() =>
    createUploadQueue(member.userId, async (uploaded) => {
      const result = await addArtwork(uploaded);
      if (result.ok) {
        setList((prev) => [fromUpload(result), ...prev]);
        setFresh((prev) => [...prev, result.artwork.id]);
        return { ok: true, artworkId: result.artwork.id };
      }
      return result.code === "plan_limit"
        ? { ok: false, error: limitText || "Your plan is full.", stop: true }
        : { ok: false, error: result.error };
    }),
  );
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
  const pending = items.filter((it) => it.status !== "error").length;

  // once a batch has arrived, the label step opens for it (unless a piece is open in the editor)
  if (pending === 0 && fresh.length > 0 && labelling === null && editing === null) {
    setLabelling(fresh);
    setFresh([]);
  }

  // closing the tab mid-upload loses those uploads: ask first
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  // the address keeps the search, filter, view and open piece (shareable, survives a reload)
  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (tag) params.set("tag", tag);
    if (view === "list") params.set("view", "list");
    if (sort !== "newest") params.set("sort", sort);
    if (show !== "all") params.set("show", show);
    if (editing) params.set("edit", editing);
    const search = params.toString();
    // null state, as the docs show: passing Next's own state makes the router skip the sync and restore the old URL later
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, [q, tag, view, sort, show, editing]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of list) for (const t of a.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
  }, [list]);

  const fits: Record<Show, (a: StudioArtwork) => boolean> = {
    all: () => true,
    unhung: (a) => !hungIn[a.id]?.length,
    unlabelled,
    sale: (a) => a.for_sale && !a.sold_at,
  };
  // only the filters that would leave something out, and something in (the one in use always stays)
  const shows = SHOWS.map(({ value: id, label }) => ({ id, label, n: list.filter(fits[id]).length })).filter(
    ({ id, n }) => id === "all" || id === show || (n > 0 && n < list.length),
  );
  const needle = q.trim().toLowerCase();
  const shown = list
    .filter(
      (a) =>
        fits[show](a) &&
        (!tag || a.tags.includes(tag)) &&
        (!needle || [a.title, a.medium, a.year?.toString(), ...a.tags].some((v) => v?.toLowerCase().includes(needle))),
    )
    .sort(ORDER[sort]);
  const editingArtwork = list.find((a) => a.id === editing);
  const selecting = selectMode || selected.size > 0;
  const allShownSelected = shown.length > 0 && shown.every((a) => selected.has(a.id));

  const limit = member.artworkLimit;
  const room = limit === null ? Infinity : Math.max(0, limit - list.length - pending);

  const askUpgrade = () =>
    upgrade({
      title: "Room for more pieces",
      blurb: `${limitText} Curators hang as many pieces as they like, in as many rooms as they want.`,
      plan: "curator",
    });

  const addFiles = (files: FileList | File[]) => {
    const all = Array.from(files);
    const images = all.filter(isImage);
    const tooBig = images.filter((f) => f.size > MAX_FILE_BYTES);
    const usable = images.filter((f) => f.size <= MAX_FILE_BYTES);
    if (usable.length && room === 0) return askUpgrade();
    const accepted = usable.slice(0, room === Infinity ? usable.length : room);
    const over = usable.length - accepted.length;

    const notes: string[] = [];
    if (all.length > images.length) notes.push(`${plural(all.length - images.length, "file")} weren't images.`);
    if (tooBig.length) notes.push(`${plural(tooBig.length, "file")} over 60 MB were left out.`);
    if (over > 0) setNotice({ text: `${limitText} ${plural(over, "piece")} didn't fit. ${notes.join(" ")}`.trim(), tone: "info", upgrade: true });
    else setNotice(notes.length ? { text: notes.join(" "), tone: "error" } : null);
    if (accepted.length) {
      queue.add(accepted);
      setView("grid");
    }
  };

  const chooseFiles = () => (room === 0 ? askUpgrade() : input.current?.click());

  const isFileDrag = (e: DragEvent) => e.dataTransfer.types.includes("Files");
  const onDragEnter = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepth.current++;
    setDragging(true);
  };
  const onDragLeave = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    dragDepth.current--;
    if (dragDepth.current <= 0) setDragging(false);
  };
  const onDrop = (e: DragEvent) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAllShown = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allShownSelected) shown.forEach((a) => next.delete(a.id));
      else shown.forEach((a) => next.add(a.id));
      return next;
    });
  const clearSelection = () => {
    setSelected(new Set());
    setSelectMode(false);
  };

  const runDelete = async () => {
    if (!confirm) return;
    setDeleting(true);
    const result = await deleteArtworks(confirm).finally(() => setDeleting(false));
    setConfirm(null);
    if (!result.ok) return setNotice({ text: result.error, tone: "error" });
    const gone = new Set(result.ids);
    setList((prev) => prev.filter((a) => !gone.has(a.id)));
    setSelected((prev) => new Set([...prev].filter((id) => !gone.has(id))));
    if (editing && gone.has(editing)) setEditing(null);
    setSelectMode(false);
    setNotice({ text: `${plural(result.ids.length, "piece")} deleted.`, tone: "info" });
  };

  const checkbox = (a: StudioArtwork, visible: boolean) => (
    <label
      className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink/70 backdrop-blur-sm transition-opacity [@media(hover:none)]:opacity-100 ${
        visible || selected.has(a.id) ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover:opacity-100"
      }`}
    >
      <input
        type="checkbox"
        checked={selected.has(a.id)}
        onChange={() => toggle(a.id)}
        aria-label={`Select ${a.title || "Untitled"}`}
        className="check"
      />
    </label>
  );

  const hungNote = (a: StudioArtwork) => {
    const rooms = hungIn[a.id];
    return rooms?.length ? `On the wall in ${rooms.join(", ")}` : "Not on a wall yet";
  };

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={(e) => isFileDrag(e) && e.preventDefault()}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative flex flex-col gap-7"
    >
      <PageHeader
        title="Artworks"
        lede={
          <>
            {`${plural(list.length, "piece")} in your collection${limit === null ? "" : `, of ${limit} on your plan`}. `}
            <span className="max-md:hidden">Drag images anywhere on this page to add more.</span>
          </>
        }
        actions={
          <button type="button" onClick={chooseFiles} className="btn-primary btn-compact">
            <Icon name="upload" className="h-4 w-4" />
            Upload
          </button>
        }
      />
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

      {showDrop && list.length > 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-md border border-dashed border-gilt/50 bg-gilt/[0.05] px-6 py-10 text-center">
          <p className="font-display text-2xl text-bone">Drag your pieces here</p>
          <p className="text-note text-stone">JPEG, PNG, WebP or HEIC, resized to 2400 px in your browser</p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={chooseFiles} className="btn-ghost btn-compact">
              Choose files
            </button>
            <button type="button" onClick={() => setShowDrop(false)} className={textButton}>
              Hide
            </button>
          </div>
        </div>
      ) : null}

      <div aria-live="polite">
        {notice ? (
          <FormNotice tone={notice.tone}>
            {notice.text}{" "}
            {notice.upgrade ? (
              <button type="button" onClick={askUpgrade} className="nav-link text-gilt">
                See what Curator adds.
              </button>
            ) : null}
          </FormNotice>
        ) : null}
      </div>

      {list.length === 0 && items.length === 0 ? (
        <EmptyState
          title="Your walls are empty. Upload your first piece."
          action={
            <button type="button" onClick={chooseFiles} className="btn-primary">
              Upload
            </button>
          }
        >
          Drag images onto this page, or choose them from your computer. They&apos;re resized in your browser and saved as they arrive.
        </EmptyState>
      ) : (
        <>
          {/* toolbar */}
          <div className="flex flex-col gap-5">
            {list.length >= FILTERS_FROM || q || tag ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <label className="col-span-2 flex flex-col gap-2 md:col-span-1">
                  <span className={fieldLabel}>Search</span>
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Title, medium, tag, year"
                    className={inputClass}
                  />
                </label>
                <label className="flex min-w-0 flex-col gap-2">
                  <span className={fieldLabel}>Tag</span>
                  <select
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    disabled={!allTags.length && !tag}
                    className={selectClass}
                  >
                    <option value="">{allTags.length ? "All tags" : "No tags yet"}</option>
                    {allTags.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                    {tag && !allTags.includes(tag) ? <option value={tag}>{tag}</option> : null}
                  </select>
                </label>
                <label className="flex min-w-0 flex-col gap-2">
                  <span className={fieldLabel}>Sort</span>
                  <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={selectClass}>
                    {SORTS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              {shows.length > 1 ? (
                <div role="group" aria-label="Show" className="-mx-5 flex max-w-[100vw] gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
                  {shows.map(({ id, label, n }) => (
                    <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={chip(show === id)}>
                      {label}
                      <span className={`font-normal lining-nums ${show === id ? "text-ink/70" : "text-stone"}`}>{n}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <span />
              )}
              <div className="ml-auto flex items-center gap-5">
                <button type="button" onClick={() => (selecting ? clearSelection() : setSelectMode(true))} className={textButton}>
                  {selecting ? "Done" : "Select"}
                </button>
                <div role="group" aria-label="Layout" className="flex rounded-full bg-bone/6 p-1">
                  {(["grid", "list"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      className={`rounded-full px-4 py-1.5 text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:outline-gilt max-lg:py-2.5 ${
                        view === v ? "bg-bone/14 text-bone" : "text-ash hover:text-bone"
                      }`}
                    >
                      {v === "grid" ? "Grid" : "List"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {shown.length === 0 && items.length === 0 ? (
            <EmptyState
              title="Nothing matches."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQ("");
                    setTag("");
                    setShow("all");
                  }}
                  className="btn-ghost btn-compact"
                >
                  Show everything
                </button>
              }
            >
              No pieces match {needle ? `“${q.trim()}”` : "that"}
              {tag ? ` tagged ${tag}` : ""}
              {show === "all" ? "" : ` under “${SHOWS.find((s) => s.value === show)?.label}”`}.
            </EmptyState>
          ) : view === "grid" ? (
            <ul className="flex flex-wrap gap-x-4 gap-y-7 [--row:9rem] after:grow-[999] after:content-[''] sm:[--row:11rem] lg:[--row:13.5rem]">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.li
                    key={item.key}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-[var(--row)] min-w-36"
                  >
                    <div className="relative h-[var(--row)] overflow-hidden rounded-[3px] bg-charcoal">
                      {item.preview ? (
                        <Thumb src={item.preview} alt="" className={`h-full w-full object-cover ${item.status === "error" ? "opacity-40" : "opacity-70"}`} />
                      ) : (
                        <div className="h-full w-full bg-bone/5 motion-safe:animate-pulse" />
                      )}
                      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-linear-to-t from-ink via-ink/85 to-transparent px-3 pb-3 pt-10">
                        {item.status === "error" ? (
                          <>
                            <p className="text-note text-ember">{item.error}</p>
                            <div className="flex gap-4">
                              {item.error !== limitText ? (
                                <button type="button" onClick={() => queue.retry(item.key)} className={textButton}>
                                  Retry
                                </button>
                              ) : null}
                              <button type="button" onClick={() => queue.dismiss(item.key)} className={`${textButton} text-ash`}>
                                Remove
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="text-note font-medium text-bone lining-nums">{uploadLabel(item)}</p>
                            <ProgressLine value={item.status === "saving" ? 1 : item.progress} />
                          </>
                        )}
                      </div>
                    </div>
                    <p className="mt-2.5 truncate text-note text-stone">{item.name}</p>
                  </motion.li>
                ))}
                {shown.map((a) => {
                  // a very long or very tall picture is cropped a little here, so its caption keeps a readable width
                  const aspect = a.image_width && a.image_height ? Math.min(2.4, Math.max(0.68, a.image_width / a.image_height)) : 1;
                  return (
                    <motion.li
                      key={a.id}
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group relative min-w-0"
                      style={{ flexGrow: aspect, flexBasis: `calc(var(--row) * ${aspect.toFixed(3)})` }}
                    >
                      <button
                        type="button"
                        onClick={() => setEditing(a.id)}
                        className="block w-full rounded-[3px] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gilt"
                      >
                        <span
                          className={`relative block overflow-hidden rounded-[3px] bg-charcoal ${
                            selected.has(a.id) ? "outline-2 outline-offset-2 outline-gilt" : ""
                          }`}
                          style={{ aspectRatio: aspect.toFixed(3) }}
                        >
                          <Thumb
                            src={a.thumb_url ?? a.image_url}
                            alt=""
                            className="h-full w-full object-cover transition-[filter] duration-300 group-hover:brightness-110"
                          />
                          {a.sold_at ? (
                            <Badge tone="ember" className="absolute bottom-2 right-2 bg-ink/90">
                              Sold
                            </Badge>
                          ) : a.for_sale ? (
                            <Badge className="absolute bottom-2 right-2 bg-ink/90">For sale</Badge>
                          ) : null}
                          {a.is_hidden ? (
                            <Badge tone="ember" className="absolute right-2 top-2 bg-ink/90">
                              Hidden
                            </Badge>
                          ) : null}
                        </span>
                        <span className="mt-2.5 flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate text-ui font-medium text-bone">{a.title || "Untitled"}</span>
                          {a.admire_count > 0 ? (
                            <span title={admireText(a.admire_count)} className="flex shrink-0 items-center gap-1 text-note text-gilt lining-nums">
                              <AdmireMark filled className="h-2.5 w-2.5" />
                              <span aria-hidden>{a.admire_count}</span>
                              <span className="sr-only">{admireText(a.admire_count)}</span>
                            </span>
                          ) : null}
                        </span>
                        <span className="block truncate text-note text-stone">
                          {hasDetails(a) ? (
                            meta(a)
                          ) : (
                            // the whole card opens the drawer; this says what it is for
                            <span className="text-gilt underline decoration-gilt/40 underline-offset-2 transition-colors group-hover:text-bone">
                              Add details
                            </span>
                          )}
                        </span>
                        <span className={hungIn[a.id]?.length ? "sr-only" : "block truncate text-note text-stone"}>{hungNote(a)}</span>
                      </button>
                      <div className="absolute left-2 top-2">{checkbox(a, selecting)}</div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          ) : (
            <ul className="flex flex-col">
              {items.map((item) => (
                <li key={item.key} className="flex items-center gap-4 border-b border-bone/10 py-3">
                  <span className="h-14 w-14 shrink-0 overflow-hidden rounded-[3px] bg-charcoal">
                    {item.preview ? <Thumb src={item.preview} alt="" className="h-full w-full object-cover opacity-70" /> : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ui text-ash">{item.name}</span>
                  <span className={`text-note ${item.status === "error" ? "text-ember" : "text-stone"}`}>
                    {item.status === "error" ? item.error : uploadLabel(item)}
                  </span>
                </li>
              ))}
              {shown.map((a) => (
                <li
                  key={a.id}
                  className={`group grid grid-cols-[auto_3.5rem_1fr_auto] items-center gap-4 border-b py-3 md:grid-cols-[auto_3.5rem_2fr_1fr_1.4fr_3.5rem_6.5rem] ${
                    selected.has(a.id) ? "border-gilt/40 bg-gilt/[0.04]" : "border-bone/10"
                  }`}
                >
                  {checkbox(a, true)}
                  <span className="h-14 w-14 overflow-hidden rounded-[3px] bg-charcoal">
                    <Thumb src={a.thumb_url ?? a.image_url} alt="" className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-ui font-medium text-bone">{a.title || "Untitled"}</span>
                    <span className="block truncate text-note text-stone">
                      {meta(a)}
                      {a.is_hidden ? <span className="text-ember"> · Hidden by the moderators</span> : null}
                      {a.sold_at ? " · Sold" : a.for_sale ? " · For sale" : ""}
                      {a.admire_count > 0 ? <span className="md:hidden"> · {admireText(a.admire_count)}</span> : null}
                    </span>
                  </span>
                  <span className="hidden text-note text-ash md:block">{sizeLine(a.width_cm, a.height_cm, units) ?? "—"}</span>
                  <span className="hidden min-w-0 md:block">
                    <span className="block truncate text-note text-ash">{a.tags.join(", ") || "—"}</span>
                    <span className="block truncate text-note text-stone">{hungNote(a)}</span>
                  </span>
                  <span
                    title={admireText(a.admire_count)}
                    className={`hidden items-center gap-1.5 text-note lining-nums md:flex ${a.admire_count ? "text-gilt/85" : "text-stone"}`}
                  >
                    <AdmireMark filled={a.admire_count > 0} className="h-2.5 w-2.5" />
                    <span aria-hidden>{a.admire_count}</span>
                    <span className="sr-only">{admireText(a.admire_count)}</span>
                  </span>
                  <button type="button" onClick={() => setEditing(a.id)} className={`${textButton} justify-self-end`}>
                    {hasDetails(a) ? "Edit" : "Add details"}
                    <span className="sr-only"> for {a.title || "Untitled"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* bulk actions */}
      <AnimatePresence>
        {selected.size > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed inset-x-0 bottom-20 z-40 lg:bottom-6 flex justify-center px-4 lg:pl-64"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-3xl border border-bone/18 bg-ledge px-6 py-3 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.9)]">
              <span className="text-ui text-bone">{selected.size} selected</span>
              <button type="button" onClick={toggleAllShown} className={textButton}>
                {allShownSelected ? "Unselect shown" : `Select all ${shown.length}`}
              </button>
              <button type="button" onClick={clearSelection} className={`${textButton} text-ash`}>
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirm([...selected])}
                className="rounded-full border border-ember/50 px-4 py-1.5 text-ui font-medium text-ember transition-colors hover:bg-ember/10"
              >
                Delete
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <Dialog
        open={editingArtwork !== undefined}
        onClose={closeEditor}
        title={`Edit ${editingArtwork?.title || "piece"}`}
        variant="drawer"
      >
        {editingArtwork ? (
          <ArtworkForm
            key={editingArtwork.id}
            artwork={editingArtwork}
            userId={member.userId}
            plan={member.plan}
            allTags={allTags}
            ai={ai}
            currency={currency}
            units={units}
            onDirty={(dirty) => {
              unsaved.current = dirty;
            }}
            onClose={closeEditor}
            onSaved={(saved, whole) => {
              setList((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
              if (!whole) return;
              setEditing(null);
              setNotice({ text: `Saved ${saved.title || "the piece"}.`, tone: "info" });
            }}
            onDelete={() => setConfirm([editingArtwork.id])}
          />
        ) : null}
      </Dialog>

      <Dialog open={labelling !== null} onClose={() => setLabelling(null)} title="Label your pieces" variant="drawer">
        {labelling ? (
          <LabelPieces
            pieces={labelling.flatMap((id) => list.find((a) => a.id === id) ?? [])}
            ai={ai}
            units={units}
            onSaved={(saved) => setList((prev) => prev.map((a) => (a.id === saved.id ? saved : a)))}
            onClose={(saved) => {
              setLabelling(null);
              if (saved) setNotice({ text: `Labelled ${plural(saved, "piece")}.`, tone: "info" });
            }}
          />
        ) : null}
      </Dialog>

      <Confirm
        open={confirm !== null}
        title={confirm && confirm.length > 1 ? `Delete ${confirm.length} pieces?` : "Delete this piece?"}
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={runDelete}
        onCancel={() => setConfirm(null)}
      >
        {confirm && confirm.length > 1 ? "They come" : "It comes"} off every wall and out of your collection, with the
        image files. This can&apos;t be undone.
      </Confirm>

      {/* dropping files anywhere on the page */}
      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm lg:pl-64">
          <div className="rounded-md border-2 border-dashed border-gilt px-16 py-12 text-center">
            <p className="font-display text-3xl text-bone">Let go to upload.</p>
            <p className="mt-2 text-note text-ash">
              {limit === null ? "No limit on your plan." : `Room for ${plural(room, "more piece")}.`}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
