"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { createRoom, reorderRooms } from "@/app/studio/actions";
import type { HungPiece } from "@/lib/hung";
import { ROOM_STYLES, roomShape, type RoomSize, type RoomStyle } from "@/lib/room";
import { FormNotice } from "@/components/auth/fields";
import HungWall from "@/components/room/HungWall";
import Icon from "@/components/ui/Icon";
import SizePicker from "./SizePicker";
import { useUpgrade } from "./Upgrade";
import { Badge, EmptyState, fieldLabel, inputClass } from "./ui";

export type RoomSummary = {
  id: string;
  name: string;
  style: RoomStyle | null;
  size: RoomSize;
  /** Its dates in a few words ("Opens 3 January"), when it has any to tell. */
  show: string | null;
  pieces: HungPiece[];
};

const arrow =
  "flex h-11 w-11 items-center justify-center rounded-full text-ash transition-colors hover:bg-bone/8 hover:text-bone focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt disabled:pointer-events-none disabled:opacity-25";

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
      <Icon name={atLimit ? "lock" : "plus"} className="h-4 w-4" />
      Add a room
      {atLimit ? <span className="sr-only">, on the Curator plan</span> : null}
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-ui text-ash">
          Visitors walk through the rooms in this order. Drag a room, or use its arrows, to change it.
        </p>
        {addButton}
      </div>

      {adding ? (
        <form
          onSubmit={create}
          className="flex flex-wrap items-end gap-5 rounded-md border border-bone/14 bg-plaque p-5"
        >
          <label className="flex min-w-56 flex-1 flex-col gap-2">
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
        <ol className="flex flex-col gap-4">
          {rooms.map((room, i) => {
            const shape = roomShape(room.size);
            return (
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
                  className={`group grid cursor-grab overflow-hidden rounded-md border bg-plaque transition-colors active:cursor-grabbing md:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)] ${
                    dragId === room.id ? "opacity-50" : ""
                  } ${overId === room.id && dragId !== room.id ? "border-gilt" : "border-bone/12 hover:border-bone/25"}`}
                >
                  {/* the wall is a second, larger way into the editor; the button beside it is the one Tab and screen readers meet */}
                  <Link href={`/studio/rooms/${room.id}`} tabIndex={-1} aria-hidden draggable={false} className="block [--wall-h:10rem] md:[--wall-h:13rem]">
                    <HungWall style={room.style ?? museumStyle} pieces={room.pieces} />
                  </Link>
                  <div className="flex min-w-0 flex-col justify-between gap-5 p-5 md:px-6">
                    <div className="flex min-w-0 flex-col items-start gap-1.5">
                      <h2 className="max-w-full break-words font-display text-[1.625rem] leading-tight text-bone">
                        <span className="text-stone lining-nums">{i + 1}.</span> {room.name}
                      </h2>
                      <p className="text-ui text-ash lining-nums">
                        {styleName(room.style ?? museumStyle)}, {shape.name.toLowerCase()}. {room.pieces.length} of {shape.slots.length} places
                        filled.
                      </p>
                      {room.show ? (
                        <Badge tone="gilt" className="mt-1">
                          {room.show}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`/studio/rooms/${room.id}`} className="btn-ghost btn-compact">
                        Open editor
                        <span className="sr-only">: {room.name}</span>
                      </Link>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => move(i, i - 1)}
                          disabled={i === 0}
                          aria-label={`Move ${room.name} earlier`}
                          className={arrow}
                        >
                          <Icon name="up" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(i, i + 1)}
                          disabled={i === rooms.length - 1}
                          aria-label={`Move ${room.name} later`}
                          className={arrow}
                        >
                          <Icon name="down" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
