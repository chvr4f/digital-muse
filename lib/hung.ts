import { pictureSize, roomShape } from "./room";

/** A picture as it hangs, for drawings of a wall: how tall it really is, and its proportions. */
export type HungPiece = { id: string; src: string; aspect: number; /** Metres. */ height: number };

type Art = {
  id: string;
  image_url: string;
  thumb_url: string | null;
  image_width: number | null;
  image_height: number | null;
  width_cm: number | null;
  height_cm: number | null;
};

/** What hangs in a room, in the order visitors pass it, at the size the room gives it. */
export function hungPieces(
  room: { id: string; size: string },
  placements: { room_id: string; artwork_id: string; wall_slot: number }[],
  artworks: Map<string, Art>,
): HungPiece[] {
  const { slots } = roomShape(room.size);
  return placements
    .filter((p) => p.room_id === room.id)
    .sort((a, b) => a.wall_slot - b.wall_slot)
    .flatMap((p) => {
      const art = artworks.get(p.artwork_id);
      const slot = slots[p.wall_slot];
      if (!art || !slot) return [];
      const aspect = art.image_width && art.image_height ? art.image_width / art.image_height : 1;
      const { height } = pictureSize(slot, aspect, { width: art.width_cm, height: art.height_cm });
      return [{ id: art.id, src: art.thumb_url ?? art.image_url, aspect, height }];
    });
}
