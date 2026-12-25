import { supabaseEnv } from "@/lib/supabase/env";

/**
 * Who's in a museum right now, as a number: each open walk joins the museum's channel and says
 * only which room it stands in. No names, no ids, nothing stored: when the tab closes, it's gone.
 * Anyone could join a channel by hand and pretend to be a crowd, so the number is company, not a
 * statistic; visits are counted elsewhere (lib/visits.ts).
 */

export type Presence = {
  /** Stand somewhere (a room's id, "door" or "end"), or step out of the count for now with null. */
  stand: (place: string | null) => void;
  leave: () => void;
};

/** A museum never says there are more than this many: past it, a number is only noise. */
export const CROWD = 99;

/** Where everyone stands, from the channel's state; anything odd in it is dropped. */
export function placesIn(state: Record<string, unknown>, me?: string): string[] {
  return Object.entries(state)
    .filter(([key]) => key !== me)
    .flatMap(([, entries]) => {
      const last: unknown = Array.isArray(entries) ? entries.at(-1) : null;
      const at = last && typeof last === "object" && "at" in last ? last.at : null;
      return typeof at === "string" && at.length <= 40 ? [at] : [];
    });
}

/** "1 other person is here", "3 others are here": null when there's nobody to speak of. */
export const othersLine = (n: number) =>
  n < 1 ? null : n === 1 ? "1 other person is here" : `${n > CROWD ? `${CROWD}+` : n} others are here`;

/**
 * Joins a museum's channel. `onChange` hears where the others stand, each time that changes. The
 * library behind it arrives only now, and if there's no connection to be had, nobody hears anything.
 */
export function joinMuseum(museumId: string, onChange: (others: string[]) => void): Presence {
  const me = crypto.randomUUID();
  let place: string | null = null;
  let gone = false;
  let joined = false;
  let close = () => {};
  let say = () => {};

  void import("@supabase/realtime-js")
    .then(({ RealtimeClient }) => {
      if (gone) return;
      const { url, key } = supabaseEnv();
      const client = new RealtimeClient(`${url.replace(/^http/, "ws")}/realtime/v1`, { params: { apikey: key } });
      const channel = client.channel(`museum:${museumId}`, { config: { presence: { key: me, enabled: true } } });
      say = () => {
        if (joined) void (place ? channel.track({ at: place }) : channel.untrack()).catch(() => {});
      };
      close = () => {
        void client.removeAllChannels().catch(() => {});
        void client.disconnect();
      };
      channel
        .on("presence", { event: "sync" }, () => onChange(placesIn(channel.presenceState(), me)))
        .subscribe((status) => {
          joined = status === "SUBSCRIBED";
          if (joined && place) say();
        });
    })
    .catch(() => {});

  return {
    stand(next) {
      if (next === place) return;
      place = next;
      say();
    },
    leave() {
      gone = true;
      close();
    },
  };
}
