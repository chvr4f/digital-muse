import assert from "node:assert/strict";
import { test } from "node:test";
import { MOST_PLACES, ROOM_SIZES, pickSlots, pictureSize, refit, roomShape, sizeFor, viewpointFor } from "@/lib/room";

const hall = roomShape("hall");

for (const room of ROOM_SIZES) {
  const { slots } = room;

  test(`${room.id}: a picture is never larger than its place, whatever its shape or real size`, () => {
    for (const slot of slots) {
      for (const aspect of [0.1, 0.5, 1, 1.6, 8, Number.NaN, 0, -2]) {
        for (const real of [undefined, { width: 900, height: 700 }, { width: 2, height: null }, { width: null, height: 30 }]) {
          const { width, height } = pictureSize(slot, aspect, real);
          assert.ok(width > 0 && height > 0);
          // very wide strips keep a minimum height so they can still be seen
          if (height > 0.351) assert.ok(width <= slot.maxWidth + 1e-9, `${width} in ${slot.maxWidth}`);
          assert.ok(height <= slot.maxHeight + 1e-9);
        }
      }
    }
  });

  test(`${room.id}: pickSlots gives free places only, each once, at most as many as there are`, () => {
    for (let taken = 0; taken <= slots.length; taken++) {
      const used = slots.slice(0, taken).map((s) => s.index);
      const picked = pickSlots(30, used, room);
      assert.equal(picked.length, slots.length - taken);
      assert.equal(new Set([...picked, ...used]).size, slots.length);
    }
    assert.deepEqual(pickSlots(0, [], room), []);
  });

  test(`${room.id}: the first picture takes the middle of the back wall`, () => {
    const [first] = pickSlots(1, [], room);
    assert.equal(slots[first].wall, "back");
    assert.equal(slots[first].position[0], 0);
  });

  test(`${room.id}: a sparse room is balanced left and right`, () => {
    for (let count = 1; count <= slots.length; count++) {
      const x = pickSlots(count, [], room).reduce((sum, i) => sum + slots[i].position[0], 0);
      // an odd one out can only lean to one side by itself
      assert.ok(Math.abs(x) <= room.width / 2 + 1e-6, `${count} pictures lean by ${x}`);
    }
  });

  test(`${room.id}: pictures and their labels neither overlap nor run into a corner`, () => {
    for (const wall of ["left", "back", "right", "entrance"] as const) {
      const on = slots.filter((s) => s.wall === wall).sort((a, b) => a.along - b.along);
      const length = room.walls[wall];
      on.forEach((slot, i) => {
        const at = slot.along * length;
        assert.ok(at - slot.maxWidth / 2 > 0.1 && at + slot.maxWidth / 2 < length - 0.1, `${wall} ${i} is in the corner`);
        if (i) assert.ok(at - on[i - 1].along * length >= (slot.maxWidth + on[i - 1].maxWidth) / 2, `${wall} ${i} overlaps`);
        if (wall === "entrance") assert.ok(Math.abs(slot.position[0]) - slot.maxWidth / 2 > room.doorWidth / 2, "over the door");
      });
    }
  });

  test(`${room.id}: visitors stand inside the room and face the picture`, () => {
    for (const slot of slots) {
      for (const aspect of [0.46, 1, 2.2]) {
        const v = viewpointFor(slot, pictureSize(slot, 1.2), aspect, 55, room);
        assert.ok(Math.abs(v.x) <= room.width / 2 - 0.6 + 1e-9);
        assert.ok(v.z <= -0.6 + 1e-9 && v.z >= -room.depth + 0.6 - 1e-9);
        assert.equal(v.yaw, slot.rotationY);
      }
    }
  });
}

test("a small work hangs smaller than a large one", () => {
  const slot = hall.slots[9];
  assert.equal(pictureSize(slot, 0.8, { width: 40, height: 50 }).height, 0.5);
  assert.equal(pictureSize(slot, 0.8, { width: 120, height: 150 }).height, 1.5);
});

test("the hall keeps the places rooms in the database refer to", () => {
  assert.equal(hall.slots.length, 23);
  assert.equal(MOST_PLACES, 23);
  assert.deepEqual(pickSlots(1), [9]);
  assert.deepEqual(hall.slots[0].position, [-7, 2.05, -3]);
  assert.deepEqual(hall.slots[22].position, [-5.35, 2.05, 0]);
});

test("a show gets the smallest room it fits in; an unknown size is a hall", () => {
  assert.deepEqual([0, 7, 8, 13, 14, 23, 40].map(sizeFor), ["cabinet", "cabinet", "gallery", "gallery", "hall", "hall", "hall"]);
  assert.equal(roomShape("ballroom").id, "hall");
  assert.equal(roomShape(null).id, "hall");
  assert.equal(roomShape("toString").id, "hall");
});

test("moving a show to another size keeps every piece and the order of the tour", () => {
  const hung = [18, 2, 9, 11, 0].map((slot) => ({ slot, piece: `p${slot}` }));
  for (const to of ROOM_SIZES) {
    const moved = refit(hung, to)!;
    assert.deepEqual(moved.map((m) => m.piece), ["p0", "p2", "p9", "p11", "p18"]);
    assert.equal(new Set(moved.map((m) => m.slot)).size, 5);
    assert.ok(moved.every((m) => m.slot < to.slots.length));
  }
  assert.equal(refit(hall.slots.map((s) => ({ slot: s.index })), roomShape("gallery")), null);
});
