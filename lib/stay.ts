/**
 * How long a visitor stays: the clock that runs in their browser while they walk, and
 * what it sends when they look away. Only sums leave the browser: seconds in all, per room
 * and per piece, and the last room they were in.
 */

/** Where the visitor is right now. */
export type StayPlace = {
  /** The room they stand in; null at the first door and at the last wall. */
  room: string | null;
  /** The piece they stand in front of, or have open. */
  piece: string | null;
  /** At the last wall. */
  end: boolean;
};

export type StayReport = {
  seconds: number;
  lastRoom: string | null;
  reachedEnd: boolean;
  rooms: { id: string; seconds: number }[];
  pieces: { id: string; seconds: number }[];
};

/** One look at a time: longer than this between two ticks and the browser was asleep, not the visitor looking. */
const LONGEST_TICK = 3;
/** Shorter than this in front of a piece is walking past it. */
const A_LOOK = 2;
/** The most one report may claim, in seconds; the server refuses more. */
export const STAY_MAX = 1800;

export class StayClock {
  private last: number | null = null;
  private total = 0;
  private rooms = new Map<string, number>();
  private pieces = new Map<string, number>();
  private lastRoom: string | null = null;
  private reachedEnd = false;

  /** Time passed (`now` in seconds) with the visitor at `place`; null while they're away or idle. */
  tick(now: number, place: StayPlace | null) {
    const passed = this.last === null ? 0 : Math.min(Math.max(0, now - this.last), LONGEST_TICK);
    this.last = now;
    if (!place) return;
    this.total += passed;
    if (place.end) this.reachedEnd = true;
    if (place.room) {
      this.lastRoom = place.room;
      this.rooms.set(place.room, (this.rooms.get(place.room) ?? 0) + passed);
    }
    if (place.piece) this.pieces.set(place.piece, (this.pieces.get(place.piece) ?? 0) + passed);
  }

  /** What has added up since the last report, in whole seconds, or null when it isn't worth sending. Starts over. */
  take(): StayReport | null {
    const seconds = Math.min(Math.round(this.total), STAY_MAX);
    if (seconds < 1) return null;
    const whole = (all: Map<string, number>, least: number) =>
      [...all]
        .filter(([, s]) => s >= least)
        .map(([id, s]) => ({ id, seconds: Math.min(Math.max(1, Math.round(s)), STAY_MAX) }));
    const report: StayReport = {
      seconds,
      lastRoom: this.lastRoom,
      reachedEnd: this.reachedEnd,
      rooms: whole(this.rooms, 0),
      pieces: whole(this.pieces, A_LOOK),
    };
    this.total = 0;
    this.rooms.clear();
    this.pieces.clear();
    return report;
  }
}
