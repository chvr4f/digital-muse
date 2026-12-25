import Link from "next/link";
import type { HungPiece } from "@/lib/hung";
import type { RoomStyle } from "@/lib/room";
import HungWall from "@/components/room/HungWall";

export type StripRoom = { id: string; name: string; style: RoomStyle; note: string; pieces: HungPiece[] };

/**
 * The whole museum unrolled: room after room in visiting order, each on its own wall colour with
 * what hangs there. Every room opens in its editor. The strip scrolls sideways, and a long room stops
 * short of the edge, so the next one always shows there is more.
 */
export default function MuseumStrip({ rooms }: { rooms: StripRoom[] }) {
  return (
    <ol className="flex overflow-x-auto overscroll-x-contain [--wall-h:13rem] [scrollbar-width:thin] md:[--wall-h:17rem]">
      {rooms.map((room, i) => (
        <li key={room.id} className="flex min-w-[13rem] max-w-[calc(100%-4.5rem)] shrink-0 grow overflow-hidden border-r-[6px] border-ink last:max-w-full last:border-r-0">
          <Link
            href={`/studio/rooms/${room.id}`}
            className="group flex w-full flex-col focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt"
          >
            <HungWall style={room.style} pieces={room.pieces} natural className="transition-[filter] duration-300 group-hover:brightness-110" />
            <span className="sticky left-0 flex w-max max-w-[80vw] flex-col px-5 py-3.5">
              <span className="font-display text-xl leading-tight text-bone">
                <span className="text-stone lining-nums">{i + 1}.</span>{" "}
                <span className="underline-offset-4 group-hover:underline">{room.name}</span>
              </span>
              <span className="mt-0.5 text-note text-stone lining-nums">{room.note}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
