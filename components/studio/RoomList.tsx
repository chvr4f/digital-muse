"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { createRoom, reorderRooms } from "@/app/studio/actions";
import { ROOM_STYLES, roomShape, type RoomSize, type RoomStyle } from "@/lib/room";
import { FormNotice } from "@/components/auth/fields";
import SizePicker from "./SizePicker";
import { useUpgrade } from "./Upgrade";
import { Badge, EmptyState, Thumb, fieldLabel, inputClass } from "./ui";

export type RoomSummary = {
  id: string;
  name: string;
  style: RoomStyle | null;
  size: RoomSize;
  /** Its dates in a few words ("Opens 3 January"), when it has any to tell. */
  show: string | null;
  hung: number;
  thumbs: string[];
};

const styleName = (style: RoomStyle) => ROOM_STYLES.find((s) => s.id === style)?.name ?? style;

/** The museum's rooms in visiting order: drag (or the arrows) to reorder, add a room, open the editor. */
export default function RoomList({
  rooms: initialRooms,
  museumStyle,
  atLimit,
}: {
  rooms: RoomSummary[];
  museumStyle: RoomStyle;
  /** The plan's room limit is reached. */
  atLimit: boolean;
}) {
  const router = useRouter();
  const upgrade = useUpgrade();
  const [rooms, setRooms] = useState(initialRooms);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [size, setSize] = useState<RoomSize>("gallery");
  const [creating, setCreating] = useState(false);

  const persist = async (next: RoomSummary[], previous: RoomSummary[]) => {
    setError(null);
    setStatus("Saving the order…");
    const result = await reorderRooms(next.map((r) => r.id));
    if (result.ok) setStatus("Order saved.");
    else {
      setRooms(previous);
      setStatus("");
      setError(result.error);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= rooms.length || from === to) return;
    const next = [...rooms];
    const [room] = next.splice(from, 1);
    next.splice(to, 0, room);
    setRooms(next);
    void persist(next, rooms);
  };

  const onDragStart = (e: DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    setDragId(id);
  };
  const onDrop = (e: DragEvent, targetId: string) => {
    e.preventDefault();
    const from = rooms.findIndex((r) => r.id === dragId);
    const to = rooms.findIndex((r) => r.id === targetId);
    setDragId(null);
    setOverId(null);
    if (from >= 0 && to >= 0) move(from, to);
  };

  const startAdding = () => {
    if (atLimit) {
      upgrade({
        title: "More rooms",
        blurb:
          "The Resident plan has one exhibition room. Curators open as many as they like and choose the order visitors walk them in.",
        plan: "curator",
      });
      return;
    }
    setAdding(true);
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    const result = await createRoom({ name, size });
    if (!result.ok) {
      setCreating(false);
      if (result.code === "plan_limit") {
        setAdding(false);
        return startAdding();
      }
      return setError(result.error);
    }
    router.push(`/studio/rooms/${result.room.id}`);
  };

  const addButton = (
    <button type="button" onClick={startAdding} className="btn-primary btn-compact">
      Add a room
      {atLimit ? <Badge className="border-ink/30 text-ink/70">Curator</Badge> : null}
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs font-light text-bone/50">
          Visitors walk through the rooms in this order. Drag a room, or use its arrows, to change it.
        </p>
        {addButton}
      </div>

      {adding ? (
        <form
          onSubmit={create}
          className="flex flex-wrap items-end gap-5 rounded-sm border border-gilt/30 bg-[#141210]/60 p-5"
        >
          <label className="flex min-w-56 flex-1 flex-col gap-1">
            <span className={fieldLabel}>Room name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="The Blue Room"
              maxLength={80}
              required
              className={inputClass}
            />
          </label>
          <SizePicker value={size} onChange={setSize} name="new-room-size" />
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setAdding(false)} className="btn-ghost btn-compact">
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="btn-primary btn-compact disabled:opacity-50"
            >
              {creating ? "Opening…" : "Open the room"}
            </button>
          </div>
        </form>
      ) : null}

      <div aria-live="polite" className="min-h-0">
        {error ? <FormNotice>{error}</FormNotice> : <p className="sr-only">{status}</p>}
      </div>

      {rooms.length === 0 ? (
        <EmptyState title="No rooms yet." action={addButton}>
          Open your first room to start hanging the show.
        </EmptyState>
      ) : (
        <ol className="flex flex-col gap-3">
          {rooms.map((room, i) => (
            <motion.li key={room.id} layout transition={{ type: "spring", stiffness: 380, damping: 34 }}>
              {/* native drag and drop lives on this inner element: motion.li keeps onDragStart for its own gestures */}
              <div
                draggable
                onDragStart={(e) => onDragStart(e, room.id)}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overId !== room.id) setOverId(room.id);
                }}
                onDrop={(e) => onDrop(e, room.id)}
                className={`group flex flex-wrap items-center gap-x-5 gap-y-4 rounded-sm border bg-[#141210]/60 p-4 backdrop-blur-md transition-colors md:flex-nowrap md:p-5 ${
                  dragId === room.id ? "opacity-50" : ""
                } ${overId === room.id && dragId !== room.id ? "border-gilt/60" : "border-bone/10 hover:border-bone/20"}`}
              >
                <span
                  aria-hidden
                  className="cursor-grab select-none text-bone/30 active:cursor-grabbing"
                  title="Drag to reorder"
                >
                  ⋮⋮
                </span>
                <span className="w-7 font-display text-3xl font-light text-bone/35 lining-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 max-md:mb-1.5">
                    <span className="max-w-full truncate font-display text-2xl font-light text-bone">{room.name}</span>
                    {room.show ? <Badge tone="muted">{room.show}</Badge> : null}
                  </p>
                  <p className="text-xs font-light text-bone/50">
                    {styleName(room.style ?? museumStyle)}
                    {room.style ? "" : " (museum default)"} · {roomShape(room.size).name}, {room.hung} of{" "}
                    {roomShape(room.size).slots.length} places filled
                  </p>
                </div>
                <div className="hidden items-center -space-x-3 lg:flex" aria-hidden>
                  {room.thumbs.map((src, k) => (
                    <span
                      key={k}
                      className="h-11 w-11 overflow-hidden rounded-sm border-2 border-[#141210] bg-charcoal"
                    >
                      <Thumb src={src} alt="" className="h-full w-full object-cover" />
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={`Move ${room.name} earlier`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-bone/15 text-bone/60 transition-colors hover:border-gilt/60 hover:text-bone disabled:opacity-25"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, i + 1)}
                    disabled={i === rooms.length - 1}
                    aria-label={`Move ${room.name} later`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-bone/15 text-bone/60 transition-colors hover:border-gilt/60 hover:text-bone disabled:opacity-25"
                  >
                    ↓
                  </button>
                </div>
                <Link href={`/studio/rooms/${room.id}`} className="btn-ghost btn-compact">
                  Open editor
                </Link>
              </div>
            </motion.li>
          ))}
        </ol>
      )}
    </div>
  );
}
