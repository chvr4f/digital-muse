import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StayClock, STAY_MAX } from "@/lib/stay";
import { staySchema } from "@/lib/validation/stay";
import {
  changeLine,
  columns,
  duration,
  heldLongest,
  inWords,
  parseSpan,
  scale,
  share,
  turnedBack,
  type VisitorReport,
} from "@/lib/visitorReport";

const ROOM = "11111111-1111-4111-8111-111111111111";
const PIECE = "22222222-2222-4222-8222-222222222222";
const door = { room: null, piece: null, end: false };
const inside = { room: ROOM, piece: null, end: false };
const looking = { room: ROOM, piece: PIECE, end: false };

const report = (over: Partial<VisitorReport> = {}): VisitorReport => ({
  days: [{ day: "2026-12-25", visitors: 12 }],
  visitors: 12,
  returning: 2,
  before: 9,
  timed: 10,
  seconds: 200,
  atTheDoor: 1,
  reachedEnd: 4,
  rooms: [
    { id: "a", visits: 9, seconds: 80, left: 1 },
    { id: "b", visits: 8, seconds: 60, left: 4 },
  ],
  pieces: [
    { id: "p", visits: 8, seconds: 20 },
    { id: "q", visits: 4, seconds: 55 },
    { id: "r", visits: 1, seconds: 900 },
  ],
  ...over,
});
/** Durations hold their number and unit together; here a plain space reads better. */
const plain = (s: string) => s.replaceAll("\u00a0", " ");
const names = { rooms: new Map([["a", "Harbours"], ["b", "One Window"]]), pieces: new Map([["p", "Low Tide"], ["q", "Quay"], ["r", "Fluke"]]) };

describe("how long a visitor stays", () => {
  it("adds up time in all, per room and per piece", () => {
    const clock = new StayClock();
    clock.tick(0, door);
    clock.tick(1, door);
    clock.tick(2, inside);
    clock.tick(3, looking);
    clock.tick(4, looking);
    clock.tick(5, looking);
    assert.deepEqual(clock.take(), {
      seconds: 5,
      lastRoom: ROOM,
      reachedEnd: false,
      rooms: [{ id: ROOM, seconds: 4 }],
      pieces: [{ id: PIECE, seconds: 3 }],
    });
  });

  it("doesn't count time away, asleep, or running backwards", () => {
    const clock = new StayClock();
    clock.tick(0, inside);
    clock.tick(1, inside);
    clock.tick(60, null);
    clock.tick(61, inside);
    // the laptop was shut for an hour
    clock.tick(3661, inside);
    clock.tick(3000, inside);
    assert.equal(clock.take()?.seconds, 1 + 1 + 3);
  });

  it("starts over after each report, and has nothing to say about nothing", () => {
    const clock = new StayClock();
    assert.equal(clock.take(), null);
    clock.tick(0, inside);
    clock.tick(2, inside);
    assert.equal(clock.take()?.seconds, 2);
    assert.equal(clock.take(), null);
    clock.tick(3, { room: null, piece: null, end: true });
    const last = clock.take();
    // still known to have been in that room, and now at the end
    assert.equal(last?.lastRoom, ROOM);
    assert.equal(last?.reachedEnd, true);
    assert.deepEqual(last?.rooms, []);
  });

  it("walking past a piece isn't looking at it", () => {
    const clock = new StayClock();
    clock.tick(0, inside);
    clock.tick(1, looking);
    clock.tick(2, inside);
    assert.deepEqual(clock.take()?.pieces, []);
  });

  it("never claims more than the server takes", () => {
    const clock = new StayClock();
    for (let s = 0; s <= STAY_MAX + 500; s++) clock.tick(s, looking);
    const sent = { museumId: ROOM, embedded: false, ...clock.take() };
    assert.equal(sent.seconds, STAY_MAX);
    assert.ok(staySchema.safeParse(sent).success);
  });
});

describe("what a browser may report", () => {
  const good = { museumId: ROOM, embedded: false, seconds: 5, lastRoom: null, reachedEnd: false, rooms: [], pieces: [] };
  it("takes a plain report", () => assert.ok(staySchema.safeParse(good).success));
  it("refuses odd ones", () => {
    for (const bad of [
      { ...good, seconds: 0 },
      { ...good, seconds: 1e9 },
      { ...good, seconds: 1.5 },
      { ...good, museumId: "x" },
      { ...good, rooms: [{ id: ROOM, seconds: -4 }] },
      { ...good, pieces: Array.from({ length: 301 }, () => ({ id: PIECE, seconds: 3 })) },
      null,
    ]) {
      assert.equal(staySchema.safeParse(bad).success, false);
    }
  });
});

describe("the Visitors page in words", () => {
  it("says durations plainly", () => {
    assert.deepEqual(
      [0, 45, 60, 200, 599, 600, 750, 3599, 3600, 3900].map((s) => plain(duration(s))),
      ["0 s", "45 s", "1 min", "3 min 20 s", "9 min 59 s", "10 min", "13 min", "1 h", "1 h", "1 h 5 min"],
    );
  });
  it("doesn't round almost all to all, or a few to none", () => {
    assert.deepEqual([share(0, 9), share(1, 1000), share(999, 1000), share(9, 9), share(3, 0)], [0, 1, 99, 100, 0]);
  });
  it("compares with the days before only when it can", () => {
    assert.equal(changeLine(12, 9, 28), "3 more than the 28 days before");
    assert.equal(changeLine(9, 12, 7), "3 fewer than the 7 days before");
    assert.equal(changeLine(9, 9, 7), "as many as the 7 days before");
    assert.equal(changeLine(9, null, 7), null);
  });
  it("names what holds people, not one person's long look", () => {
    assert.equal(heldLongest(report())?.id, "q");
    assert.equal(heldLongest(report({ pieces: [{ id: "r", visits: 1, seconds: 900 }] })), null);
  });
  it("says where people turn back only when it's clear", () => {
    assert.equal(turnedBack(report()), "b");
    assert.equal(turnedBack(report({ atTheDoor: 5 })), "door");
    assert.equal(turnedBack(report({ atTheDoor: 4 })), null);
    assert.equal(turnedBack(report({ atTheDoor: 2, rooms: [] })), null);
  });
  it("puts it together", () => {
    assert.equal(
      plain(inWords(report(), 28, names).join(" ")),
      "12 people walked through in the last 28 days, 3 more than the 28 days before. A typical visit lasts 3 min 20 s. “Quay” holds people longest: 55 s, typically. Most of those who don’t reach the last wall leave from One Window.",
    );
    assert.deepEqual(inWords(report({ visitors: 1, before: null, timed: 0, seconds: null }), 7, names), [
      "1 person walked through in the last 7 days.",
    ]);
    // a piece or room since taken away isn't named
    assert.equal(inWords(report(), 28, { rooms: new Map(), pieces: new Map() }).length, 2);
  });
  it("reads the period from the address, and nothing else", () => {
    assert.deepEqual(["7", "90", "28", "365", undefined, ["7"]].map(parseSpan), [7, 90, 28, 28, 28, 28]);
  });
});

describe("the visitors chart", () => {
  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ day: new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10), visitors: 1 }));
  it("draws days, then whole weeks up to today", () => {
    assert.equal(columns(days(28)).length, 28);
    const weeks = columns(days(90));
    assert.equal(weeks.length, 12);
    assert.ok(weeks.every((w) => w.value === 7));
    assert.equal(weeks[11].name, "23 Dec – 29 Dec");
  });
  it("picks a round scale without fractions of a visitor", () => {
    assert.deepEqual(scale(0), { top: 1, lines: [0, 1] });
    assert.deepEqual(scale(3), { top: 3, lines: [0, 1, 2, 3] });
    assert.deepEqual(scale(17), { top: 20, lines: [0, 5, 10, 15, 20] });
    assert.deepEqual(scale(240), { top: 300, lines: [0, 100, 200, 300] });
    for (let n = 1; n < 3000; n += 7) assert.ok(scale(n).top >= n && scale(n).lines.length <= 5, String(n));
  });
});
