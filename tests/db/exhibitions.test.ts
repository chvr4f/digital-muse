import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { artist, cleanUp, day, hang, must, URL_, visitor } from "../setup/stack";

after(cleanUp);

const walkable = async (room: string) => must(await visitor.from("placements").select("id").eq("room_id", room)).length > 0;

test("a room opens and closes on its dates", async () => {
  const me = await artist();
  const set = async (dates: { opens_on?: string | null; closes_on?: string | null; keep_after?: boolean }) =>
    must(await me.db.from("rooms").update(dates).eq("id", me.room.id).select());

  await set({ opens_on: day(-3), closes_on: day(3) });
  assert.equal(await walkable(me.room.id), true, "while it is on");
  await set({ opens_on: day(3), closes_on: day(9) });
  assert.equal(await walkable(me.room.id), false, "before it opens");
  assert.deepEqual(must(await visitor.from("artworks").select("id").eq("owner_id", me.id)), [], "its pieces show early");
  await set({ opens_on: day(-9), closes_on: day(-3), keep_after: false });
  assert.equal(await walkable(me.room.id), false, "after it closed");
  await set({ keep_after: true });
  assert.equal(await walkable(me.room.id), true, "closed, and kept");
});

test("a room can't close before it opens", async () => {
  const me = await artist();
  assert.ok((await me.db.from("rooms").update({ opens_on: day(5), closes_on: day(2) }).eq("id", me.room.id)).error);
});

test("a small room holds only as many as it has places", async () => {
  const me = await artist({ works: 2 });
  const places = must(await me.db.rpc("room_places", { size: "cabinet" }));
  const { error } = await me.db.rpc("save_room_layout", {
    p_room: me.room.id,
    p_layout: [{ artwork_id: me.pieces[0].id, wall_slot: places }],
    p_size: "cabinet",
  });
  assert.ok(error, "hung past the last place");
});

test("an old address still leads to the museum, and nobody else can take it", async () => {
  const [me, other] = await Promise.all([artist(), artist()]);
  const next = `test-${randomUUID().slice(0, 12)}`;
  must(await me.db.from("museums").update({ slug: next }).eq("id", me.museum.id).select());
  assert.equal(must(await visitor.rpc("current_address", { old_slug: me.slug })), next);
  assert.equal((await other.db.rpc("slug_available", { candidate: me.slug })).data, false);
  assert.ok((await other.db.from("museums").update({ slug: me.slug }).eq("id", other.museum.id)).error);
});

test("a museum is listed only when its artist asked for it", async () => {
  const me = await artist({ works: 3 });
  const listed = async () => must(await visitor.rpc("now_showing", { p_limit: 100, p_offset: 0 })).some((m) => m.slug === me.slug);
  assert.equal(await listed(), false);
  must(await me.db.from("museums").update({ is_listed: true }).eq("id", me.museum.id).select());
  assert.equal(await listed(), true);
});

test("files go only into the member's own folder", async () => {
  const [me, other] = await Promise.all([artist({ works: 0 }), artist({ works: 0 })]);
  const sound = new Blob([new Uint8Array(64)], { type: "audio/mpeg" });
  const put = (who: string) => me.db.storage.from("audio").upload(`${who}/${randomUUID()}.mp3`, sound);
  const mine = await put(me.id);
  assert.equal(mine.error, null);
  assert.ok((await put(other.id)).error, "wrote into another member's folder");
  assert.ok((await visitor.storage.from("audio").upload(`${me.id}/${randomUUID()}.mp3`, sound)).error);
  await other.db.storage.from("audio").remove([mine.data!.path]);
  assert.equal((await fetch(`${URL_}/storage/v1/object/public/audio/${mine.data!.path}`)).status, 200, "another member deleted it");
  await me.db.storage.from("audio").remove([mine.data!.path]);
});

test("a note stays with its piece when the room is hung again", async () => {
  const me = await artist({ works: 2 });
  const [a, b] = me.pieces;
  must(await me.db.rpc("save_room_layout", { p_room: me.room.id, p_layout: [{ artwork_id: a.id, wall_slot: 0, note: "Start here." }, { artwork_id: b.id, wall_slot: 1 }] }));
  await hang(me, me.room.id, [b.id, a.id]);
  const after = must(await me.db.from("placements").select("artwork_id, wall_slot, note").eq("room_id", me.room.id).order("wall_slot"));
  assert.deepEqual(after, [{ artwork_id: b.id, wall_slot: 0, note: null }, { artwork_id: a.id, wall_slot: 1, note: "Start here." }]);
});
