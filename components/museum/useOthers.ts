import { useEffect, useRef, useState } from "react";
import { joinMuseum, type Presence } from "@/lib/presence";

/** Everything that matters more loads first. */
const AFTER_MS = 3000;

/**
 * Where the other visitors of this museum stand right now (room ids, "door", "end").
 * `place`: where this visitor stands, or null to look without being counted (the artist).
 */
export function useOthers({ museumId, on, place }: { museumId: string; on: boolean; place: string | null }): string[] {
  const [others, setOthers] = useState<string[]>([]);
  const presence = useRef<Presence | null>(null);
  const here = useRef(place);

  useEffect(() => {
    here.current = place;
    if (document.visibilityState === "visible") presence.current?.stand(place);
  }, [place]);

  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(() => {
      presence.current = joinMuseum(museumId, setOthers);
      if (document.visibilityState === "visible") presence.current.stand(here.current);
    }, AFTER_MS);
    // a tab in the background is nobody in the room
    const look = () => presence.current?.stand(document.visibilityState === "visible" ? here.current : null);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
      presence.current?.leave();
      presence.current = null;
      setOthers([]);
    };
  }, [museumId, on]);

  return others;
}
