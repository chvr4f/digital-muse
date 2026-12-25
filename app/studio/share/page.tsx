import type { Metadata } from "next";
import ShareKit from "@/components/studio/ShareKit";
import { PageHeader } from "@/components/studio/ui";
import { showLine } from "@/lib/exhibition";
import { museumUrl } from "@/lib/slug";
import { getPlacements, getReadiness, getRooms, getStudio, requestOrigin } from "../data";

export const metadata: Metadata = { title: "Share" };

/** Everything that brings people to the museum: the link, the QR code, things to print, and the code for another site. */
export default async function SharePage() {
  const studio = await getStudio("/studio/share");
  const { museum } = studio;
  const [rooms, ready, origin] = await Promise.all([getRooms(museum.id), getReadiness(studio), requestOrigin()]);
  const placements = await getPlacements(rooms.map((r) => r.id));

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        label="Studio · Share"
        title="Share"
        lede="Your link, a code to scan, a poster for the window, labels for a real wall, and your museum inside your own site."
      />
      <ShareKit
        name={museum.name}
        slug={museum.slug}
        url={museumUrl(museum.slug, origin)}
        published={museum.is_published}
        listed={museum.is_listed}
        gaps={ready.gaps}
        rooms={rooms.map((r) => ({
          id: r.id,
          name: r.name,
          pieces: placements.filter((p) => p.room_id === r.id).length,
          show: showLine({ opensOn: r.opens_on, closesOn: r.closes_on, keepAfter: r.keep_after }),
        }))}
      />
    </div>
  );
}
