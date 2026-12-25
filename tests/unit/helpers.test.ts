import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { cleanMedium, cleanNote, cleanTags, cleanTitle } from "@/lib/ai/clean";
import { assignSlots, orderByColour, orderByYear } from "@/lib/curate";
import { intentParam, parseIntent, returnPath } from "@/lib/intent";
import { PLANS, PLAN_LIMITS, STUDIO_FEATURES, planIncludes } from "@/lib/plans";
import { seededRandom } from "@/lib/random";
import { relativeDate } from "@/lib/relativeDate";

test("an intent survives the trip through the address, and nothing else does", () => {
  const id = randomUUID();
  for (const intent of [{ kind: "admire", artworkId: id }, { kind: "follow" }, { kind: "guestbook" }, { kind: "report", artworkId: id }] as const) {
    assert.deepEqual(parseIntent(intentParam(intent)), intent);
  }
  for (const bad of ["admire:1", "delete:" + id, "", null, ["follow"]]) assert.equal(parseIntent(bad), null);
  assert.ok(returnPath("rosa", { kind: "admire", artworkId: id }).startsWith("/m/rosa?intent=admire%3A"));
});

test("sorting by colour and year keeps every piece", () => {
  const items = [
    { id: "blue", palette: ["#2040c0"], year: 1999 },
    { id: "grey", palette: ["#808080"], year: null },
    { id: "red", palette: ["#c02020"], year: 2020 },
    { id: "none", palette: [], year: 1870 },
  ];
  assert.deepEqual(orderByColour(items).map((i) => i.id), ["red", "blue", "grey", "none"]);
  assert.deepEqual(orderByYear(items).map((i) => i.id), ["none", "blue", "red", "grey"]);
  assert.deepEqual(assignSlots(["a", "b"], [12, 3]), [{ artwork_id: "a", wall_slot: 3 }, { artwork_id: "b", wall_slot: 12 }]);
});

test("what a model writes is tidied or refused", () => {
  assert.equal(cleanTitle('"Harbour at dusk."'), "Harbour at dusk");
  assert.equal(cleanTitle("After Van Gogh"), null);
  assert.equal(cleanTitle("Visit www.spam.example"), null);
  assert.equal(cleanMedium("oil on Canvas (Procreate)"), "Oil on canvas");
  assert.deepEqual(cleanTags(["#Sea", "sea", "x", "a very long tag name here"], 6, []), ["sea"]);
  const long = cleanNote("word ".repeat(80));
  assert.ok(long && long.length <= 160 && long.endsWith("…"));
});

test("plans: every built feature has a place, and paid plans hold more", () => {
  assert.equal(PLAN_LIMITS.resident.rooms, 1);
  assert.equal(PLAN_LIMITS.patron.artworks, null);
  assert.ok(planIncludes("patron", "curator") && !planIncludes("resident", "curator"));
  for (const f of STUDIO_FEATURES) if (f.href) assert.ok(f.href.startsWith("/studio"));
  assert.equal(new Set(PLANS.map((p) => p.slug)).size, PLANS.length);
});

test("seeded random numbers repeat", () => {
  const [a, b] = [seededRandom(7), seededRandom(7)];
  for (let i = 0; i < 50; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test("dates in words", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(relativeDate("2026-12-24T11:59:40Z", now), "just now");
  assert.equal(relativeDate("2026-12-23T12:00:00Z", now), "yesterday");
  assert.equal(relativeDate("2025-03-12T12:00:00Z", now), "12 Mar 2025");
});
