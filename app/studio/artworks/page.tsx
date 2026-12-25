import type { Metadata } from "next";
import ArtworkLibrary from "@/components/studio/ArtworkLibrary";
import { aiEnabled } from "@/lib/ai";
import { isCurrency } from "@/lib/money";
import { isUnits } from "@/lib/units";
import { isShow, isSort } from "../types";
import { getArtworks, getPlacements, getRooms, getStudio } from "../data";

export const metadata: Metadata = { title: "Artworks" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ArtworksPage({ searchParams }: PageProps<"/studio/artworks">) {
  const { member, museum } = await getStudio("/studio/artworks");
  const [params, artworks, rooms] = await Promise.all([searchParams, getArtworks(member.userId), getRooms(museum.id)]);
  const placements = await getPlacements(rooms.map((r) => r.id));
  const sort = one(params.sort);
  const show = one(params.show);

  // which rooms each piece hangs in, in room order
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const hungIn: Record<string, string[]> = {};
  for (const room of rooms) {
    for (const p of placements) {
      if (p.room_id !== room.id) continue;
      const names = (hungIn[p.artwork_id] ??= []);
      const name = roomName.get(room.id)!;
      if (!names.includes(name)) names.push(name);
    }
  }

  return (
    <ArtworkLibrary
      artworks={artworks}
      hungIn={hungIn}
      ai={aiEnabled()}
      currency={isCurrency(museum.currency) ? museum.currency : "USD"}
      units={isUnits(museum.units) ? museum.units : "cm"}
      member={{ userId: member.userId, plan: member.plan, artworkLimit: member.artworkLimit }}
      initial={{
        q: one(params.q).slice(0, 100),
        tag: one(params.tag).slice(0, 40),
        view: one(params.view) === "list" ? "list" : "grid",
        sort: isSort(sort) ? sort : "newest",
        show: isShow(show) ? show : "all",
        edit: one(params.edit) || null,
        upload: one(params.upload) === "1",
        label: one(params.label) === "1",
      }}
    />
  );
}
