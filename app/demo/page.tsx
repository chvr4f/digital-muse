import type { Metadata } from "next";
import MuseumExperience from "@/components/museum/MuseumExperience";
import MuseumText from "@/components/museum/MuseumText";
import { DEMO_GUESTBOOK, DEMO_MUSEUM, DEMO_PATH } from "@/lib/demo";

const description = "Walk a finished Muse museum: two rooms, ten works, a guided tour and a label beside every piece.";

export const metadata: Metadata = {
  title: "Demo exhibition",
  description,
  alternates: { canonical: DEMO_PATH },
};

/** The sample museum: the same viewer members' museums use, over the works in lib/demo.ts. */
export default function DemoPage() {
  return (
    <main className="h-dvh overflow-hidden bg-ink">
      <MuseumText museum={DEMO_MUSEUM} />
      <MuseumExperience museum={DEMO_MUSEUM} viewer={null} guestbook={DEMO_GUESTBOOK} intent={null} />
    </main>
  );
}
