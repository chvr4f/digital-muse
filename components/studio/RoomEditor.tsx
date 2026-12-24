"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CurateProposal } from "@/app/ai/actions";
import { deleteRoom, saveLayout, updateRoom } from "@/app/studio/actions";
import type { StudioArtwork, StudioPlacement, StudioRoom } from "@/app/studio/types";
import { planIncludes, type PlanSlug } from "@/lib/plans";
import {
  ROOM,
  ROOM_STYLES,
  SLOTS,
  SLOTS_PER_ROOM,
  WALL_LABELS,
  WALL_LENGTH,
  isRoomStyle,
  pickSlots,
  pictureSize,
  type RoomStyle,
  type Wall,
} from "@/lib/room";
import type { RoomPictureData } from "@/components/room/RoomScene";
import { WALL_ORDER, WALL_TONE } from "@/components/room/tones";
import { FormNotice } from "@/components/auth/fields";
import Confirm from "./Confirm";
import CurateDialog from "./CurateDialog";
import FeatureButton from "./FeatureButton";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import { useRefreshNudge } from "./RefreshNudge";
import { EmptyState, Thumb, fieldLabel, inputClass, textButton } from "./ui";

const RoomCanvas = dynamic(() => import("@/components/room/RoomCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-ink">
      <p className="text-[0.75rem] uppercase tracking-[0.35em] text-bone/55 motion-safe:animate-pulse">Opening the room…</p>
    </div>
  ),
});

/** Slot number → artwork id. */
type Layout = Record<number, string>;
type Selection = { kind: "artwork"; id: string } | { kind: "slot"; slot: number } | null;
type Payload = { kind: "artwork"; id: string } | { kind: "slot"; slot: number };

const MIME = "application/x-muse-piece";

function toLayout(placements: StudioPlacement[]): Layout {
  return Object.fromEntries(placements.map((p) => [p.wall_slot, p.artwork_id]));
}

/** artwork id → its curator's note in this room. */
function toNotes(placements: StudioPlacement[]): Record<string, string> {
  return Object.fromEntries(placements.flatMap((p) => (p.note ? [[p.artwork_id, p.note]] : [])));
}

function slotName(slot: number) {
  const s = SLOTS[slot];
  const n = SLOTS.filter((x) => x.wall === s.wall).findIndex((x) => x.index === slot) + 1;
  return `${WALL_LABELS[s.wall]}, place ${n}`;
}

export default function RoomEditor({
  room,
  rooms,
  artworks,
  placements,
  elsewhere,
  museumStyle,
  canDelete,
  plan,
  ai,
}: {
  room: StudioRoom;
  rooms: Pick<StudioRoom, "id" | "name">[];
  artworks: StudioArtwork[];
  placements: StudioPlacement[];
  /** Other rooms each piece hangs in. */
  elsewhere: Record<string, string[]>;
  museumStyle: RoomStyle;
  canDelete: boolean;
  plan: PlanSlug;
  /** An AI provider is configured. */
  ai: boolean;
}) {
  const router = useRouter();
  const afterSave = useRefreshNudge();
  const [layout, setLayout] = useState<Layout>(() => toLayout(placements));
  const saved = useRef<Layout>(toLayout(placements));
  const saveSeq = useRef(0);
  // the piece being dragged; kept here too because not every browser exposes custom drag types until the drop
  const dragging = useRef<Payload | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [overSlot, setOverSlot] = useState<number | null>(null);
  const [overLibrary, setOverLibrary] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const [name, setName] = useState(room.name);
  const [savedName, setSavedName] = useState(room.name);
  const [style, setStyle] = useState<RoomStyle | null>(isRoomStyle(room.style) ? room.style : null);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>(() => toNotes(placements));
  const [curating, setCurating] = useState(false);

  const byId = new Map(artworks.map((a) => [a.id, a]));
  const slotOf = new Map(Object.entries(layout).map(([slot, id]) => [id, Number(slot)]));
  const effectiveStyle = style ?? museumStyle;
  const tone = WALL_TONE[effectiveStyle];
  const filled = Object.keys(layout).length;
  const unhung = artworks.filter((a) => !slotOf.has(a.id) && !elsewhere[a.id]?.length);

  // ———————————————— saving ————————————————

  /**
   * Saves the walls. Pieces keep their curator's notes unless `noteChanges` sets one
   * (a string) or clears it (null). Returns the error, if any.
   */
  const commit = async (next: Layout, message?: string, noteChanges: Record<string, string | null> = {}) => {
    setLayout(next);
    setSelection(null);
    const seq = ++saveSeq.current;
    setStatus({ text: "Saving…", tone: "info" });
    const result = await saveLayout({
      roomId: room.id,
      slots: Object.entries(next).map(([slot, artwork_id]) => ({
        artwork_id,
        wall_slot: Number(slot),
        ...(artwork_id in noteChanges ? { note: noteChanges[artwork_id] } : {}),
      })),
    });
    if (seq !== saveSeq.current) return null; // a newer change is on its way
    if (result.ok) {
      saved.current = next;
      setNotes(toNotes(result.placements));
      setStatus({ text: message ?? "Saved.", tone: "info" });
      afterSave();
      return null;
    }
    setLayout(saved.current);
    setStatus({ text: result.error, tone: "error" });
    return result.error;
  };

  const acceptHang = (proposal: CurateProposal) => {
    const next: Layout = Object.fromEntries(proposal.slots.map((s) => [s.wall_slot, s.artwork_id]));
    const changes = Object.fromEntries(proposal.slots.flatMap((s) => (s.note ? [[s.artwork_id, s.note]] : [])));
    const written = Object.keys(changes).length;
    return commit(
      next,
      written ? "The curator's hang is up, with a note beside each piece." : "The curator's hang is up.",
      changes,
    );
  };

  const dropNotes = (ids: string[]) =>
    void commit(
      layout,
      ids.length === 1 ? "Note removed." : "Notes removed.",
      Object.fromEntries(ids.map((id) => [id, null])),
    );

  /** Hangs a piece in a slot. If it was already on these walls, whatever hung in the target swaps into its old place. */
  const place = (artworkId: string, slot: number) => {
    const from = slotOf.get(artworkId);
    if (from === slot) return setSelection(null);
    const next = { ...layout };
    const displaced = next[slot];
    if (from !== undefined) delete next[from];
    next[slot] = artworkId;
    if (from !== undefined && displaced) next[from] = displaced;
    const title = byId.get(artworkId)?.title || "The piece";
    void commit(next, `${title} hangs on the ${slotName(slot).toLowerCase()}.`);
  };

  const remove = (slot: number) => {
    const next = { ...layout };
    const id = next[slot];
    delete next[slot];
    void commit(next, `${byId.get(id)?.title || "The piece"} is back in the library.`);
  };

  const fillEmpty = () => {
    const slots = pickSlots(unhung.length, Object.keys(layout).map(Number));
    if (!slots.length) return;
    const next = { ...layout };
    // oldest first, so the walls follow the order the work was made or uploaded
    const queue = [...unhung].reverse();
    slots.forEach((slot, i) => (next[slot] = queue[i].id));
    void commit(next, `Hung ${slots.length} piece${slots.length === 1 ? "" : "s"}.`);
  };

  // ———————————————— pointer, touch and keyboard ————————————————

  const clickSlot = (slot: number) => {
    if (selection?.kind === "artwork") return place(selection.id, slot);
    if (selection?.kind === "slot") {
      if (selection.slot === slot) return setSelection(null);
      return place(layout[selection.slot], slot);
    }
    if (layout[slot]) return setSelection({ kind: "slot", slot });
    setStatus({ text: "Choose a piece from the library first, then the place for it.", tone: "info" });
  };

  const clickLibrary = (id: string) =>
    setSelection((sel) => (sel?.kind === "artwork" && sel.id === id ? null : { kind: "artwork", id }));

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && selection) {
      e.stopPropagation();
      setSelection(null);
    }
    if ((e.key === "Delete" || e.key === "Backspace") && selection?.kind === "slot") {
      e.preventDefault();
      remove(selection.slot);
    }
  };

  const startDrag = (e: DragEvent, payload: Payload) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(MIME, JSON.stringify(payload));
    e.dataTransfer.setData("text/plain", payload.kind === "artwork" ? payload.id : String(payload.slot));
    dragging.current = payload;
    setSelection(null);
  };
  const endDrag = () => {
    dragging.current = null;
    setOverSlot(null);
    setOverLibrary(false);
  };
  const readDrag = (e: DragEvent): Payload | null => {
    if (dragging.current) return dragging.current;
    try {
      return JSON.parse(e.dataTransfer.getData(MIME)) as Payload;
    } catch {
      return null;
    }
  };
  const isPiece = (e: DragEvent) => dragging.current !== null || e.dataTransfer.types.includes(MIME);

  const dropOnSlot = (e: DragEvent, slot: number) => {
    e.preventDefault();
    setOverSlot(null);
    const payload = readDrag(e);
    if (!payload) return;
    if (payload.kind === "artwork") place(payload.id, slot);
    else if (payload.slot !== slot && layout[payload.slot]) place(layout[payload.slot], slot);
  };
  const dropOnLibrary = (e: DragEvent) => {
    e.preventDefault();
    setOverLibrary(false);
    const payload = readDrag(e);
    if (payload?.kind === "slot" && layout[payload.slot]) remove(payload.slot);
  };

  // ———————————————— room details ————————————————

  const saveName = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === savedName) return setName(savedName);
    const result = await updateRoom({ id: room.id, name: trimmed });
    if (result.ok) {
      setSavedName(result.room.name);
      setName(result.room.name);
      setStatus({ text: "Room renamed.", tone: "info" });
      afterSave();
    } else {
      setName(savedName);
      setStatus({ text: result.error, tone: "error" });
    }
  };

  const saveStyle = async (value: string) => {
    const next = isRoomStyle(value) ? value : null;
    const before = style;
    setStyle(next);
    const result = await updateRoom({ id: room.id, style: next });
    if (result.ok) {
      afterSave();
      return;
    }
    setStyle(before);
    setStatus({ text: result.error, tone: "error" });
  };

  const takeDown = async () => {
    setDeleting(true);
    const result = await deleteRoom(room.id);
    if (result.ok) return router.push("/studio/rooms");
    setDeleting(false);
    setConfirmDelete(false);
    setStatus({ text: result.error, tone: "error" });
  };

  const pictures: RoomPictureData[] = Object.entries(layout).flatMap(([slot, id]) => {
    const a = byId.get(id);
    if (!a) return [];
    return [
      {
        id: a.id,
        url: a.image_url,
        aspect: (a.image_width ?? 1) / (a.image_height ?? 1),
        slot: Number(slot),
        widthCm: a.width_cm,
        heightCm: a.height_cm,
      },
    ];
  });

  const needle = search.trim().toLowerCase();
  const library = artworks.filter(
    (a) => !needle || [a.title, a.medium, ...a.tags].some((v) => v?.toLowerCase().includes(needle)),
  );
  const selectedArtwork = selection?.kind === "artwork" ? byId.get(selection.id) : undefined;

  // what hangs, in the order visitors meet it
  const tour = Object.entries(layout)
    .map(([slot, artwork_id]) => ({ artwork_id, wall_slot: Number(slot) }))
    .sort((a, b) => a.wall_slot - b.wall_slot);
  const hungNotes = tour.flatMap((t) => (notes[t.artwork_id] ? [{ id: t.artwork_id, art: byId.get(t.artwork_id), note: notes[t.artwork_id] }] : []));

  // ———————————————— drawing ————————————————

  const wallDrawing = (wall: Wall) => {
    const length = WALL_LENGTH[wall];
    const slots = SLOTS.filter((s) => s.wall === wall);
    const count = slots.filter((s) => layout[s.index]).length;
    return (
      <figure key={wall} className="flex flex-col gap-3" style={{ width: `${(length / ROOM.depth) * 100}%` }}>
        <div
          className="relative w-full rounded-[2px] border border-bone/10"
          style={{ aspectRatio: `${length} / ${ROOM.height}`, background: tone.wall }}
        >
          <div className="absolute inset-x-0 bottom-0 h-[3%]" style={{ background: tone.floor }} />
          {wall === "entrance" ? (
            <div
              className="absolute bottom-0 bg-ink"
              style={{
                left: `${50 - (ROOM.doorWidth / length) * 50}%`,
                width: `${(ROOM.doorWidth / length) * 100}%`,
                height: `${(ROOM.doorHeight / ROOM.height) * 100}%`,
              }}
            />
          ) : null}
          {slots.map((s) => {
            const id = layout[s.index];
            const art = id ? byId.get(id) : undefined;
            const size = art
              ? pictureSize(s, (art.image_width ?? 1) / (art.image_height ?? 1), { width: art.width_cm, height: art.height_cm })
              : null;
            const isSelected = selection?.kind === "slot" && selection.slot === s.index;
            const isTarget = selection !== null && !isSelected;
            const isOver = overSlot === s.index;
            return (
              <div
                key={s.index}
                className="absolute"
                style={{
                  left: `${s.along * 100}%`,
                  top: `${(1 - ROOM.hangY / ROOM.height) * 100}%`,
                  width: `${(s.maxWidth / length) * 100}%`,
                  height: `${(s.maxHeight / ROOM.height) * 100}%`,
                  translate: "-50% -50%",
                }}
              >
                <button
                  type="button"
                  draggable={Boolean(art)}
                  onDragStart={(e) => startDrag(e, { kind: "slot", slot: s.index })}
                  onDragEnd={endDrag}
                  onDragOver={(e) => {
                    if (!isPiece(e)) return;
                    e.preventDefault();
                    if (overSlot !== s.index) setOverSlot(s.index);
                  }}
                  onDragLeave={() => setOverSlot((o) => (o === s.index ? null : o))}
                  onDrop={(e) => dropOnSlot(e, s.index)}
                  onClick={() => clickSlot(s.index)}
                  aria-pressed={isSelected}
                  aria-label={`${slotName(s.index)}: ${art ? art.title || "Untitled" : "empty"}`}
                  className={`flex h-full w-full items-center justify-center rounded-[2px] transition-colors focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-gilt ${
                    isOver ? "bg-gilt/25 outline-1 outline-dashed outline-gilt" : isSelected ? "outline-2 outline-gilt" : ""
                  } ${art ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
                >
                  {art && size ? (
                    <span
                      className="block p-[3%] shadow-[0_6px_14px_-4px_rgba(0,0,0,0.6)]"
                      style={{
                        width: `${(size.width / s.maxWidth) * 100}%`,
                        height: `${(size.height / s.maxHeight) * 100}%`,
                        background: tone.frame,
                      }}
                    >
                      <Thumb src={art.thumb_url ?? art.image_url} alt="" className="h-full w-full object-cover" />
                    </span>
                  ) : (
                    <span
                      className={`block h-[62%] w-[62%] border border-dashed transition-opacity ${isTarget || isOver ? "opacity-70" : "opacity-20"}`}
                      style={{ borderColor: tone.mark }}
                    />
                  )}
                </button>
                {art ? (
                  <button
                    type="button"
                    onClick={() => remove(s.index)}
                    aria-label={`Take ${art.title || "Untitled"} down`}
                    className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full border border-bone/30 bg-ink text-[0.75rem] text-bone/80 hover:border-ember hover:text-ember md:flex"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        <figcaption className="text-[0.75rem] uppercase tracking-[0.3em] text-bone/45">
          {WALL_LABELS[wall]} · {count} of {slots.length}
        </figcaption>
      </figure>
    );
  };

  return (
    <div onKeyDown={onKeyDown} className="flex flex-col gap-8">
      {/* header */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/studio/rooms" className="nav-link text-[0.75rem] uppercase tracking-[0.3em] text-bone/55 hover:text-bone">
            ← Rooms
          </Link>
          {rooms.length > 1 ? (
            <nav aria-label="Other rooms" className="flex flex-wrap gap-2">
              {rooms.map((r) => (
                <Link
                  key={r.id}
                  href={`/studio/rooms/${r.id}`}
                  aria-current={r.id === room.id ? "page" : undefined}
                  className={`rounded-full border px-3 py-1 text-[0.75rem] uppercase tracking-[0.22em] transition-colors ${
                    r.id === room.id ? "border-gilt/60 text-gilt" : "border-bone/15 text-bone/50 hover:text-bone"
                  }`}
                >
                  {r.id === room.id ? savedName : r.name}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="museum-label">Studio · Room editor</p>
            <label className="sr-only" htmlFor="room-name">
              Room name
            </label>
            <input
              id="room-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              maxLength={80}
              className="headline w-full max-w-xl rounded-none border-0 border-b border-transparent bg-transparent px-0 pb-1 text-bone transition-colors hover:border-bone/20 focus:border-gilt focus:outline-none"
              style={{ fontSize: "clamp(2rem, 3.6vw, 3.1rem)" }}
            />
            <p className="text-xs font-light text-bone/50">
              {filled} of {SLOTS_PER_ROOM} places filled. Drag a piece onto a wall, or choose a piece and then its place.
              Drag between places to swap; drag back to the library to take a piece down.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-5">
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>Room style</span>
              <select
                value={style ?? ""}
                onChange={(e) => saveStyle(e.target.value)}
                className={`${inputClass} cursor-pointer appearance-none pr-6`}
              >
                <option value="" className="bg-ink">
                  Museum default ({ROOM_STYLES.find((s) => s.id === museumStyle)?.name})
                </option>
                {ROOM_STYLES.map((s) => (
                  <option key={s.id} value={s.id} className="bg-ink">
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={fillEmpty} disabled={!unhung.length || filled >= SLOTS_PER_ROOM} className={`pb-3 ${textButton}`}>
              Hang the rest{unhung.length ? ` (${unhung.length})` : ""}
            </button>
            {planIncludes(plan, "curator") ? (
              <button type="button" onClick={() => setCurating(true)} aria-haspopup="dialog" className="btn-ghost btn-compact">
                <span aria-hidden className="mr-2">✦</span>Curate
              </button>
            ) : (
              <FeatureButton feature="ai-curator" plan={plan} className="btn-ghost btn-compact">
                <span aria-hidden className="mr-2">✦</span>Curate
              </FeatureButton>
            )}
            <button type="button" onClick={() => setPreview(true)} className="btn-primary btn-compact">
              Preview in 3D
            </button>
          </div>
        </div>
        <div aria-live="polite" className="min-h-5">
          {status?.tone === "error" ? (
            <FormNotice>{status.text}</FormNotice>
          ) : (
            <p className="text-xs font-light text-bone/45">
              {selectedArtwork
                ? `${selectedArtwork.title || "Untitled"} chosen. Now pick its place on the walls (Esc to cancel).`
                : selection?.kind === "slot"
                  ? `${slotName(selection.slot)} chosen. Pick another place to swap, or press Delete to take it down.`
                  : status?.text}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* library */}
        <aside
          aria-label="Library"
          onDragOver={(e) => {
            if (!isPiece(e)) return;
            e.preventDefault();
            setOverLibrary(true);
          }}
          onDragLeave={() => setOverLibrary(false)}
          onDrop={dropOnLibrary}
          className={`flex flex-col gap-4 self-start rounded-sm border p-4 transition-colors lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] ${
            overLibrary ? "border-gilt/60 bg-gilt/5" : "border-bone/10 bg-[#141210]/50"
          }`}
        >
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-light text-bone">Library</h2>
            <span className="text-[0.75rem] uppercase tracking-[0.25em] text-bone/40">{artworks.length}</span>
          </div>
          {artworks.length ? (
            <>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a piece"
                aria-label="Find a piece"
                className={inputClass}
              />
              <ul className="-mx-1 flex max-h-[22rem] flex-col gap-1 overflow-y-auto px-1 lg:max-h-none lg:flex-1">
                {library.map((a) => {
                  const here = slotOf.get(a.id);
                  const there = elsewhere[a.id];
                  const chosen = selection?.kind === "artwork" && selection.id === a.id;
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => startDrag(e, { kind: "artwork", id: a.id })}
                        onDragEnd={endDrag}
                        onClick={() => clickLibrary(a.id)}
                        aria-pressed={chosen}
                        className={`flex w-full cursor-grab items-center gap-3 rounded-sm p-1.5 text-left transition-colors active:cursor-grabbing ${
                          chosen ? "bg-gilt/15 ring-1 ring-gilt/60" : "hover:bg-bone/5"
                        }`}
                      >
                        <span className={`h-12 w-12 shrink-0 overflow-hidden rounded-[2px] bg-charcoal ${here !== undefined ? "opacity-45" : ""}`}>
                          <Thumb src={a.thumb_url ?? a.image_url} alt="" className="h-full w-full object-cover" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-light text-bone/85">{a.title || "Untitled"}</span>
                          <span className={`block truncate text-[0.75rem] font-light ${here !== undefined ? "text-gilt/80" : "text-bone/40"}`}>
                            {here !== undefined
                              ? slotName(here)
                              : there?.length
                                ? `In ${there.join(", ")}`
                                : "Not on a wall"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {library.length === 0 ? <li className="py-4 text-center text-xs font-light text-bone/40">Nothing matches.</li> : null}
              </ul>
            </>
          ) : (
            <p className="text-sm font-light leading-relaxed text-bone/50">
              Your walls are empty.{" "}
              <Link href="/studio/artworks?upload=1" className="nav-link text-gilt">
                Upload your first piece.
              </Link>
            </p>
          )}
        </aside>

        {/* the walls, to scale, as wide as the column allows (they scale down rather than scroll) */}
        <div className="min-w-0 pb-2">
          {artworks.length === 0 && filled === 0 ? (
            <EmptyState
              title="Your walls are empty. Upload your first piece."
              action={
                <Link href="/studio/artworks?upload=1" className="btn-primary">
                  Upload
                </Link>
              }
            />
          ) : (
            <div className="flex w-full flex-col items-center gap-10">{WALL_ORDER.map(wallDrawing)}</div>
          )}
        </div>
      </div>

      {hungNotes.length ? (
        <section aria-labelledby="room-notes" className="flex flex-col gap-4 rounded-sm border border-bone/10 bg-[#141210]/50 p-5 md:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="room-notes" className="font-display text-xl font-light text-bone">
                Curator&apos;s notes
              </h2>
              <p className="text-xs font-light text-bone/45">Visitors read these on each piece&apos;s label. Your own story stays as you wrote it.</p>
            </div>
            <button type="button" onClick={() => dropNotes(hungNotes.map((n) => n.id))} className={textButton}>
              Remove all
            </button>
          </div>
          <ol className="flex flex-col">
            {hungNotes.map((n) => (
              <li key={n.id} className="flex items-start gap-4 border-b border-bone/10 py-3 last:border-b-0">
                <span className="h-10 w-10 shrink-0 overflow-hidden rounded-[2px] bg-charcoal">
                  {n.art ? <Thumb src={n.art.thumb_url ?? n.art.image_url} alt="" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-light text-bone/85">{n.art?.title || "Untitled"}</span>
                  <span className="text-[0.8125rem] font-light italic leading-relaxed text-bone/60">{n.note}</span>
                </span>
                <button
                  type="button"
                  onClick={() => dropNotes([n.id])}
                  aria-label={`Remove the note on ${n.art?.title || "Untitled"}`}
                  className={`${textButton} shrink-0 pt-1 text-bone/45`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {canDelete ? (
        <div className="flex justify-end border-t border-bone/10 pt-6">
          <button type="button" onClick={() => setConfirmDelete(true)} className={`${textButton} text-ember hover:text-ember/70`}>
            Take this room down
          </button>
        </div>
      ) : null}

      <Dialog open={preview} onClose={() => setPreview(false)} title={`${savedName} in 3D`} variant="full">
        <div className="relative h-dvh w-full">
          <RoomCanvas style={effectiveStyle} pictures={pictures} label={`${savedName}, preview`} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-linear-to-b from-ink/80 to-transparent p-6 md:p-8">
            <div className="text-scrim">
              <p className="museum-label mb-2">Preview</p>
              <p className="font-display text-3xl font-light text-bone">{savedName}</p>
            </div>
            <div className="pointer-events-auto">
              <CloseButton onClick={() => setPreview(false)} label="Close the preview" />
            </div>
          </div>
        </div>
      </Dialog>

      <CurateDialog
        open={curating}
        onClose={() => setCurating(false)}
        roomId={room.id}
        roomName={savedName}
        hung={tour}
        byId={byId}
        notes={notes}
        ai={ai}
        onAccept={acceptHang}
      />

      <Confirm
        open={confirmDelete}
        title="Take this room down?"
        confirmLabel="Take it down"
        busy={deleting}
        onConfirm={takeDown}
        onCancel={() => setConfirmDelete(false)}
      >
        {savedName} closes and its walls are cleared. The pieces stay in your collection, ready to hang elsewhere.
      </Confirm>
    </div>
  );
}
