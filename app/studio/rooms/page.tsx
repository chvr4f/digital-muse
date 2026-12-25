import type { Metadata } from "next";
import { showLine } from "@/lib/exhibition";
import { isRoomStyle, roomShape } from "@/lib/room";
import RoomList, { type RoomSummary } from "@/components/studio/RoomList";
import { PageHeader } from "@/components/studio/ui";
import { getArtworks, getPlacements, getRooms, getStudio } from "../data";

export const metadata: Metadata = { title: "Rooms" };

export default async function RoomsPage() {
  const { member, museum } = await getStudio("/studio/rooms");
  const [rooms, artworks] = await Promise.all([getRooms(museum.id), getArtworks(member.userId)]);
  const placements = await getPlacements(rooms.map((r) => r.id));
  const thumb = new Map(artworks.map((a) => [a.id, a.thumb_url ?? a.image_url]));

  const summaries: RoomSummary[] = rooms.map((room) => {
    const hung = placements.filter((p) => p.room_id === room.id).sort((a, b) => a.wall_slot - b.wall_slot);
    return {
      id: room.id,
      name: room.name,
      style: isRoomStyle(room.style) ? room.style : null,
      size: roomShape(room.size).id,
      show: showLine({ opensOn: room.opens_on, closesOn: room.closes_on, keepAfter: room.keep_after }),
      hung: hung.length,
      thumbs: hung.slice(0, 5).flatMap((p) => thumb.get(p.artwork_id) ?? []),
    };
  });

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Studio · Rooms"
        title="Rooms"
        lede={
          member.roomLimit === null
            ? "A cabinet takes 7 pieces, a gallery 13, a hall 23. Give a room an introduction and dates and it's an exhibition."
            : `A room takes 7, 13 or 23 pieces, depending on its size. Your plan has ${member.roomLimit} room.`
        }
      />
      <RoomList
        rooms={summaries}
        museumStyle={isRoomStyle(museum.room_style) ? museum.room_style : "classic_wood"}
        atLimit={member.roomLimit !== null && rooms.length >= member.roomLimit}
      />
    </div>
  );
}
