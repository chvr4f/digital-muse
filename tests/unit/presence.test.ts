import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { othersLine, placesIn } from "@/lib/presence";

describe("who else is here", () => {
  it("counts the others, not yourself, and drops what doesn't belong", () => {
    const state = {
      me: [{ at: "a" }],
      ana: [{ at: "a" }, { at: "b" }],
      ben: [{ at: "door" }],
      odd: [{ at: 7 }],
      long: [{ at: "x".repeat(500) }],
      empty: [],
      junk: "hello",
    };
    assert.deepEqual(placesIn(state, "me"), ["b", "door"]);
    assert.deepEqual(placesIn({}), []);
  });
  it("says it in words", () => {
    assert.deepEqual([0, 1, 3, 99, 4000].map(othersLine), [
      null,
      "1 other person is here",
      "3 others are here",
      "99 others are here",
      "99+ others are here",
    ]);
  });
});
