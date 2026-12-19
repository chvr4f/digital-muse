import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { aiEnabled } from "@/lib/ai";
import { isRoomStyle } from "@/lib/room";
import RoomEditor from "@/components/studio/RoomEditor";
import { getArtworks, getPlacements, getRooms, getStudio } from "../../data";

export const metadata: Metadata = { title: "Room editor" };

export default async function RoomEditorPage({ params }: PageProps<"/studio/rooms/[id]">) {
  const { id } = await params;
  const { member, museum } = await getStudio(`/studio/rooms/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();

  const [rooms, artworks] = await Promise.all([getRooms(museum.id), getArtworks(member.userId)]);
  const room = rooms.find((r) => r.id === id);
  if (!room) notFound();
  const placements = await getPlacements(rooms.map((r) => r.id));

  // the other rooms each piece already hangs in
  const names = new Map(rooms.map((r) => [r.id, r.name]));
  const elsewhere: Record<string, string[]> = {};
  for (const p of placements) {
    if (p.room_id === room.id) continue;
    const list = (elsewhere[p.artwork_id] ??= []);
    const name = names.get(p.room_id)!;
    if (!list.includes(name)) list.push(name);
  }

  return (
    <RoomEditor
      key={room.id}
      room={room}
      rooms={rooms.map(({ id, name }) => ({ id, name }))}
      artworks={artworks}
      placements={placements.filter((p) => p.room_id === room.id)}
      elsewhere={elsewhere}
      museumStyle={isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood"}
      canDelete={rooms.length > 1}
      plan={member.plan}
      ai={aiEnabled()}
    />
  );
}
