import assert from "node:assert/strict";
import { test } from "node:test";
import { datesLine, daysUntil, roomMoment, showLine } from "@/lib/exhibition";
import { firstFree, nextStep, type NextStepInput } from "@/lib/nextStep";

const TODAY = "2026-12-24";

test("both dates are part of the show", () => {
  const at = (opensOn: string | null, closesOn: string | null) => roomMoment({ opensOn, closesOn }, TODAY);
  assert.equal(at(null, null), "now");
  assert.equal(at("2026-12-24", "2026-12-24"), "now");
  assert.equal(at("2026-12-25", null), "coming");
  assert.equal(at(null, "2026-12-23"), "past");
});

test("dates read as people write them", () => {
  const line = (opensOn: string | null, closesOn: string | null) => datesLine({ opensOn, closesOn }, TODAY);
  assert.equal(line(null, null), null);
  assert.equal(line("2026-12-01", "2026-12-31"), "1 December – 31 December");
  assert.equal(line("2026-12-20", "2027-02-28"), "20 December 2026 – 28 February 2027");
  assert.equal(line(null, "2027-02-28"), "Until 28 February 2027");
  assert.equal(line(null, "2026-12-20"), "Closed 20 December");
  assert.equal(line("2027-01-03", null), "From 3 January 2027");
  assert.equal(line("2026-11-03", null), "Since 3 November");
  assert.equal(daysUntil("2027-01-03", TODAY), 10);
});

test("the Studio says where a room is in its life", () => {
  const say = (opensOn: string | null, closesOn: string | null, keepAfter = false) => showLine({ opensOn, closesOn, keepAfter }, TODAY);
  assert.equal(say(null, null), null);
  assert.equal(say("2027-01-03", null), "Opens 3 January 2027");
  assert.equal(say(null, "2026-12-30"), "On show until 30 December");
  assert.equal(say(null, "2026-12-01"), "Closed 1 December");
  assert.equal(say(null, "2026-12-01", true), "Past exhibition");
});

const room = (id: string, extra: Partial<NextStepInput["rooms"][number]> = {}) => ({
  id,
  name: id,
  size: "cabinet",
  opens_on: null,
  closes_on: null,
  ...extra,
});
const pieces = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `a${from + i}`, title: `Work ${i}`, is_hidden: false }));
const hang = (room_id: string, n: number, from = 0) => pieces(n, from).map((p) => ({ room_id, artwork_id: p.id }));
const base: NextStepInput = {
  published: true,
  listed: false,
  newEnquiries: 0,
  waitingEntries: 0,
  artworks: pieces(7),
  rooms: [room("One")],
  placements: hang("One", 7),
  visitors: 3,
};
const step = (extra: Partial<NextStepInput>) => nextStep({ ...base, ...extra }, TODAY)?.title ?? null;

test("the next step answers people first, then the walls, then the world", () => {
  assert.equal(step({}), null);
  assert.equal(step({ newEnquiries: 1, waitingEntries: 2 }), "1 enquiry to answer");
  assert.equal(step({ waitingEntries: 2 }), "2 guests signed your guestbook");
  assert.equal(step({ artworks: [], placements: [] }), "Upload your first piece");
  assert.equal(step({ artworks: [{ id: "a0", title: "IMG_2041", is_hidden: false }, ...pieces(6, 1)] }), "1 piece on the walls has no title");
  assert.equal(step({ artworks: pieces(9), placements: hang("One", 4) }), "Hang 3 more in One");
  assert.equal(step({ visitors: 0 }), "Tell someone it's open");
  assert.equal(step({ visitors: null }), null);
});

test("a show about to close with nothing after it is worth a word; with another open, it isn't", () => {
  const closing = room("Winter", { closes_on: "2026-12-25" });
  assert.equal(step({ rooms: [closing], placements: hang("Winter", 7) }), "Winter closes tomorrow");
  assert.equal(step({ rooms: [closing, room("Two")], placements: [...hang("Winter", 7), ...hang("Two", 7)] }), null);
});

test("closed rooms are never offered as space", () => {
  assert.equal(firstFree([room("Old", { closes_on: "2026-12-01" })], [], TODAY), null);
  assert.equal(firstFree([room("Old", { closes_on: "2026-12-01" }), room("New")], [], TODAY)?.room.id, "New");
});
