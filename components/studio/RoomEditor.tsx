"use client";

import { useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CurateProposal } from "@/app/ai/actions";
import { deleteRoom, saveLayout, updateRoom } from "@/app/studio/actions";
import type { StudioArtwork, StudioPlacement, StudioRoom } from "@/app/studio/types";
import { showLine } from "@/lib/exhibition";
import { planIncludes, type PlanSlug } from "@/lib/plans";
import {
  HANG_Y,
  ROOM_STYLES,
  WALL_LABELS,
  isRoomStyle,
  pickSlots,
  pictureSize,
  refit,
  roomShape,
  sizeFor,
  type RoomShape,
  type RoomSize,
  type RoomStyle,
  type Wall,
} from "@/lib/room";
import type { RoomPictureData } from "@/components/room/RoomScene";
import { WALL_ORDER, WALL_TONE } from "@/components/room/tones";
import { useStoredFlag } from "@/lib/useStored";
import { FormNotice } from "@/components/auth/fields";
import Room3D, { Drawn } from "@/components/room/Room3D";
import Confirm from "./Confirm";
import CurateDialog from "./CurateDialog";
import FeatureButton from "./FeatureButton";
import ShowPanel from "./ShowPanel";
import SizePicker from "./SizePicker";
import Dialog, { CloseButton } from "@/components/ui/Dialog";
import Icon from "@/components/ui/Icon";
import { Badge, EmptyState, Thumb, fieldLabel, inputClass, selectClass, textButton } from "./ui";

const opening = () => (
  <div className="flex h-full w-full items-center justify-center bg-ink">
    <p className="text-ui text-ash motion-safe:animate-pulse">Opening the room…</p>
  </div>
);
const LiveRoom = dynamic(() => import("./LiveRoom"), { ssr: false, loading: opening });

/** Walls are drawn to one scale: this many metres fill the column, so a cabinet looks as small as it is. */
const PLAN_METRES = 13;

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

function placeName({ slots }: RoomShape, slot: number) {
  const s = slots[slot];
  const n = slots.filter((x) => x.wall === s.wall).findIndex((x) => x.index === slot) + 1;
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
  const [size, setSize] = useState<RoomSize>(roomShape(room.size).id);
  const savedSize = useRef(size);
  const [show, setShow] = useState(room);
  const [live, setLive] = useStoredFlag("muse:live-room");
  /** The place the live view looks at. */
  const [focus, setFocus] = useState<{ slot: number } | null>(null);

  const shape = roomShape(size);
  const places = shape.slots.length;
  const moment = showLine({ opensOn: show.opens_on, closesOn: show.closes_on, keepAfter: show.keep_after });
  const slotName = (slot: number) => placeName(shape, slot);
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
  const commit = async (
    next: Layout,
    message?: string,
    noteChanges: Record<string, string | null> = {},
    nextSize: RoomSize = size,
  ) => {
    setLayout(next);
    setSize(nextSize);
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
      size: nextSize,
    }).catch(() => null);
    if (seq !== saveSeq.current) return null; // a newer change is on its way
    if (result?.ok) {
      saved.current = next;
      savedSize.current = nextSize;
      setNotes(toNotes(result.placements));
      setStatus({ text: message ?? "Saved.", tone: "info" });
      return null;
    }
    setLayout(saved.current);
    setSize(savedSize.current);
    const error = result?.error ?? "Couldn't reach the studio. The walls are as you last saved them.";
    setStatus({ text: error, tone: "error" });
    return error;
  };

  /** Another size: every piece keeps its turn in the tour, on the places a room that big would use. */
  const resize = (to: RoomSize) => {
    if (to === size) return;
    const target = roomShape(to);
    const moved = refit(
      Object.entries(layout).map(([slot, id]) => ({ id, slot: Number(slot) })),
      target,
    );
    if (!moved) return setStatus({ text: `A ${target.name.toLowerCase()} takes ${target.slots.length} pieces. Take some down first.`, tone: "error" });
    setFocus(null);
    void commit(Object.fromEntries(moved.map((m) => [m.slot, m.id])), `A ${target.name.toLowerCase()} now, with ${target.slots.length} places.`, {}, to);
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
    setFocus({ slot });
    void commit(next, `${title} hangs on the ${slotName(slot).toLowerCase()}.`);
  };

  const remove = (slot: number) => {
    const next = { ...layout };
    const id = next[slot];
    delete next[slot];
    void commit(next, `${byId.get(id)?.title || "The piece"} is back in the library.`);
  };

  const fillEmpty = () => {
    const slots = pickSlots(unhung.length, Object.keys(layout).map(Number), shape);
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
    if (layout[slot]) {
      setFocus({ slot });
      return setSelection({ kind: "slot", slot });
    }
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
    if (!result.ok) {
      setStyle(before);
      setStatus({ text: result.error, tone: "error" });
    }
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
    const length = shape.walls[wall];
    // the wall up to a little over the door: above that there is only ceiling
    const drawn = shape.doorHeight + 0.5;
    const slots = shape.slots.filter((s) => s.wall === wall);
    if (!slots.length) return null;
    const count = slots.filter((s) => layout[s.index]).length;
    return (
      <figure
        key={wall}
        className="flex w-full flex-col gap-3 md:w-(--wall)"
        style={{ "--wall": `${Math.min(100, (length / Math.max(shape.depth, PLAN_METRES)) * 100)}%` } as CSSProperties}
      >
        {/* on a phone a wall drawn to scale leaves nothing to tap: its places in a row, in the order visitors meet them */}
        <ol className="grid grid-cols-4 gap-2 md:hidden">
          {slots.map((s) => {
            const art = layout[s.index] ? byId.get(layout[s.index]) : undefined;
            const isSelected = selection?.kind === "slot" && selection.slot === s.index;
            return (
              <li key={s.index}>
                <button
                  type="button"
                  onClick={() => clickSlot(s.index)}
                  aria-pressed={isSelected}
                  aria-label={`${slotName(s.index)}: ${art ? art.title || "Untitled" : "empty"}`}
                  className={`flex aspect-square w-full items-center justify-center overflow-hidden rounded-[2px] border ${
                    isSelected ? "border-gilt outline-1 outline-gilt" : art ? "border-bone/15" : "border-dashed border-bone/25"
                  } ${selection && !isSelected ? "bg-gilt/10" : "bg-charcoal"}`}
                >
                  {art ? (
                    <Thumb src={art.thumb_url ?? art.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Icon name="plus" className="h-4 w-4 text-stone" />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <div
          className="relative hidden w-full rounded-[2px] border border-bone/10 md:block"
          style={{ aspectRatio: `${length} / ${drawn}`, background: `linear-gradient(180deg, rgb(0 0 0 / 0.22), transparent 55%), ${tone.wall}` }}
        >
          <div className="absolute inset-x-0 bottom-0 h-[3%]" style={{ background: tone.floor }} />
          {wall === "entrance" ? (
            <div
              className="absolute bottom-0 bg-ink"
              style={{
                left: `${50 - (shape.doorWidth / length) * 50}%`,
                width: `${(shape.doorWidth / length) * 100}%`,
                height: `${(shape.doorHeight / drawn) * 100}%`,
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
                className="group absolute"
                style={{
                  left: `${s.along * 100}%`,
                  top: `${(1 - HANG_Y / drawn) * 100}%`,
                  width: `${(s.maxWidth / length) * 100}%`,
                  height: `${(s.maxHeight / drawn) * 100}%`,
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
                {art && size ? (
                  <button
                    type="button"
                    onClick={() => remove(s.index)}
                    // on the picture's own corner, however small it hangs in its place
                    style={{
                      right: `calc(${((1 - size.width / s.maxWidth) * 50).toFixed(1)}% - 0.75rem)`,
                      top: `calc(${((1 - size.height / s.maxHeight) * 50).toFixed(1)}% - 0.75rem)`,
                    }}
                    aria-label={`Take ${art.title || "Untitled"} down`}
                    className={`absolute hidden h-6 w-6 items-center justify-center rounded-full bg-ink text-bone shadow-[0_0_0_1px_rgba(236,231,221,0.35)] transition-opacity hover:bg-ember hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-gilt group-hover:opacity-100 md:flex [@media(hover:none)]:opacity-100 ${
                      isSelected ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <Icon name="close" className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
        <figcaption className="text-ui text-ash lining-nums">
          <span className="font-medium text-bone">{WALL_LABELS[wall]}</span>, {count} of {slots.length} filled
        </figcaption>
      </figure>
    );
  };

  return (
    <div onKeyDown={onKeyDown} className="flex flex-col gap-8">
      {/* the name on screen is a field to type in: this one says where you are */}
      <h1 className="sr-only">Room: {savedName}</h1>
      {/* header */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href="/studio/rooms" className="nav-link inline-flex items-center gap-2 text-ui font-medium text-ash hover:text-bone">
            <Icon name="left" className="h-4 w-4" />
            Rooms
          </Link>
          {rooms.length > 1 ? (
            <nav
              aria-label="Other rooms"
              className="-mx-5 flex max-w-[100vw] gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:border-l md:border-bone/12 md:py-1 md:pl-5 md:pr-0"
            >
              {rooms.map((r) => (
                <Link
                  key={r.id}
                  href={`/studio/rooms/${r.id}`}
                  aria-current={r.id === room.id ? "page" : undefined}
                  className={`flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-ui font-medium transition-colors focus-visible:outline-2 focus-visible:outline-gilt lg:min-h-9 ${
                    r.id === room.id ? "bg-bone text-ink" : "bg-bone/6 text-ash hover:bg-bone/11 hover:text-bone"
                  }`}
                >
                  {r.id === room.id ? savedName : r.name}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
          <div className="min-w-0 flex-1">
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
              className="headline -mx-2 w-[calc(100%+1rem)] max-w-2xl rounded-md bg-transparent px-2 pb-1 text-[2.25rem] text-bone transition-colors hover:bg-bone/5 focus:bg-bone/7 focus:outline-2 focus:outline-gilt md:text-[2.75rem]"
            />
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-copy text-ash lining-nums">
              {filled} of {places} places filled
              {moment ? <Badge tone="gilt">{moment}</Badge> : null}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {planIncludes(plan, "curator") ? (
              <button type="button" onClick={() => setCurating(true)} aria-haspopup="dialog" className="btn-ghost btn-compact">
                <Icon name="spark" className="h-4.5 w-4.5 text-gilt" />
                Curate
              </button>
            ) : (
              <FeatureButton feature="ai-curator" plan={plan} className="btn-ghost btn-compact">
                <Icon name="spark" className="h-4.5 w-4.5 text-gilt" />
                Curate
              </FeatureButton>
            )}
            <button type="button" onClick={() => setPreview(true)} className="btn-primary btn-compact">
              Preview in 3D
            </button>
          </div>
        </div>

        {/* the room itself: how big, which walls, and what still waits to be hung */}
        <div className="grid items-end gap-x-6 gap-y-5 rounded-md border border-bone/12 bg-plaque p-4 md:grid-cols-[auto_minmax(14rem,20rem)_1fr] md:p-5">
          <SizePicker value={size} hung={filled} onChange={resize} />
          <label className="flex min-w-0 flex-col gap-2">
            <span className={fieldLabel}>Room style</span>
            <select value={style ?? ""} onChange={(e) => saveStyle(e.target.value)} className={selectClass}>
              <option value="">Museum default ({ROOM_STYLES.find((s) => s.id === museumStyle)?.name})</option>
              {ROOM_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 md:min-h-11 md:justify-end">
            <button type="button" onClick={fillEmpty} disabled={!unhung.length || filled >= places} className={textButton}>
              Hang the rest{unhung.length ? ` (${unhung.length})` : ""}
            </button>
            <button type="button" onClick={() => setLive(!live)} aria-pressed={live} className={`max-lg:hidden ${textButton}`}>
              {live ? "Hide live view" : "Live view"}
            </button>
          </div>
          {filled > 0 && roomShape(sizeFor(filled)).slots.length < places ? (
            <p className="text-ui text-ash md:col-span-3">
              {filled} {filled === 1 ? "piece" : "pieces"} would fill a {roomShape(sizeFor(filled)).name.toLowerCase()} better.{" "}
              <button type="button" onClick={() => resize(sizeFor(filled))} className="text-gilt underline decoration-gilt/40 underline-offset-4 hover:text-bone">
                Make the room smaller
              </button>
            </p>
          ) : null}
        </div>

        {/* what to do next with the walls, always in the same place */}
        <div aria-live="polite" className="min-h-6">
          {status?.tone === "error" ? (
            <FormNotice>{status.text}</FormNotice>
          ) : (
            <p className="text-copy text-ash">
              {selectedArtwork
                ? `${selectedArtwork.title || "Untitled"} chosen. Now pick its place on the walls (Esc to cancel).`
                : selection?.kind === "slot"
                  ? `${slotName(selection.slot)} chosen. Pick another place to swap, or press Delete to take it down.`
                  : (status?.text ?? (
                      <>
                        Choose a piece, then its place on a wall.{" "}
                        <span className="max-md:hidden">Or drag it there, and back to the library to take it down.</span>
                      </>
                    ))}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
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
          className={`flex flex-col gap-4 self-start rounded-md border p-4 transition-colors lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] ${
            overLibrary ? "border-gilt bg-gilt/10" : "border-bone/12 bg-plaque"
          }`}
        >
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-[1.375rem] leading-tight text-bone">Library</h2>
            <span className="text-note text-stone lining-nums">
              {artworks.length} {artworks.length === 1 ? "piece" : "pieces"}
            </span>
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
                        className={`flex w-full cursor-grab items-center gap-3 rounded-md p-1.5 text-left transition-colors active:cursor-grabbing ${
                          chosen ? "bg-gilt/15 ring-1 ring-gilt/60" : "hover:bg-bone/5"
                        }`}
                      >
                        <span className={`h-12 w-12 shrink-0 overflow-hidden rounded-[2px] bg-charcoal ${here !== undefined ? "opacity-45" : ""}`}>
                          <Thumb src={a.thumb_url ?? a.image_url} alt="" className="h-full w-full object-cover" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-ui font-medium text-bone">{a.title || "Untitled"}</span>
                          <span className={`block truncate text-note ${here !== undefined ? "text-gilt" : "text-stone"}`}>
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
                {library.length === 0 ? <li className="py-4 text-center text-note text-stone">Nothing matches.</li> : null}
              </ul>
            </>
          ) : (
            <p className="text-copy leading-relaxed text-stone">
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
        <section aria-labelledby="room-notes" className="flex flex-col gap-4 rounded-md border border-bone/12 bg-plaque p-5 md:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="room-notes" className="font-display text-[1.625rem] leading-tight text-bone">
                Curator&apos;s notes
              </h2>
              <p className="text-note text-stone">Visitors read these on each piece&apos;s label. Your own story stays as you wrote it.</p>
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
                  <span className="truncate text-ui font-medium text-bone">{n.art?.title || "Untitled"}</span>
                  <span className="text-note italic leading-relaxed text-ash">{n.note}</span>
                </span>
                <button
                  type="button"
                  onClick={() => dropNotes([n.id])}
                  aria-label={`Remove the note on ${n.art?.title || "Untitled"}`}
                  className={`${textButton} shrink-0 pt-1 text-stone`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <ShowPanel room={show} hung={filled} plan={plan} ai={ai} onSaved={(r) => setShow((s) => ({ ...s, ...r }))} />

      {canDelete ? (
        <div className="flex justify-end border-t border-bone/10 pt-6">
          <button type="button" onClick={() => setConfirmDelete(true)} className={`${textButton} text-ember hover:text-ember/70`}>
            Take this room down
          </button>
        </div>
      ) : null}

      {/* the room as visitors see it, following the hang; put away while the full preview is open */}
      {live && !preview ? (
        <section
          aria-label="Live view of the room"
          className="fixed bottom-6 right-6 z-30 hidden w-[25rem] overflow-hidden rounded-md border border-bone/20 bg-ink shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] lg:block"
        >
          <div className="aspect-[16/10]">
            <Drawn instead="This browser can't draw it just now. The plan beside it works all the same.">
              <LiveRoom key={size} style={effectiveStyle} size={size} pictures={pictures} focus={focus} />
            </Drawn>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-bone/10 px-4 py-2.5">
            <span className="text-note text-stone">Follows the piece you place</span>
            <span className="flex items-center gap-4">
              <button type="button" onClick={() => setPreview(true)} className={textButton}>
                Walk in
              </button>
              <button type="button" onClick={() => setLive(false)} aria-label="Hide the live view" className={`${textButton} text-stone`}>
                Hide
              </button>
            </span>
          </div>
        </section>
      ) : null}

      {/* on a phone the walls are a scroll away from the library: what's chosen stays in reach */}
      {selection ? (
        <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-4 rounded-md border border-gilt/50 bg-ledge px-4 py-3 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)] md:hidden">
          <span className="min-w-0 truncate text-ui text-bone/80">
            {selectedArtwork
              ? `${selectedArtwork.title || "Untitled"}: choose its place`
              : selection.kind === "slot"
                ? byId.get(layout[selection.slot])?.title || "Untitled"
                : null}
          </span>
          <span className="flex shrink-0 items-center gap-5">
            {selection.kind === "slot" ? (
              <button type="button" onClick={() => remove(selection.slot)} className={`${textButton} text-ember`}>
                Take down
              </button>
            ) : null}
            <button type="button" onClick={() => setSelection(null)} className={textButton}>
              Cancel
            </button>
          </span>
        </div>
      ) : null}

      <Dialog open={preview} onClose={() => setPreview(false)} title={`${savedName} in 3D`} variant="full">
        <div className="relative h-dvh w-full">
          <Room3D key={size} style={effectiveStyle} size={size} pictures={pictures} label={`${savedName}, preview`} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-linear-to-b from-ink/80 to-transparent p-6 md:p-8">
            <div className="text-scrim">
              <p className="font-display text-3xl text-bone">{savedName}</p>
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
        waiting={artworks.filter((a) => !slotOf.has(a.id) && !elsewhere[a.id]?.length && !a.is_hidden).length}
        free={places - filled}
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
