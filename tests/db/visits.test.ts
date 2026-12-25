import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { artist, cleanUp, must, server } from "../setup/stack";

after(cleanUp);

const someone = () => randomBytes(32).toString("hex");
type Artist = Awaited<ReturnType<typeof artist>>;
const stay = (at: Artist, who: string, seconds: number, more: { pieces?: { id: string; seconds: number }[]; end?: boolean } = {}) =>
  server.rpc("record_stay", {
    p_museum: at.museum.id,
    p_visitor: who,
    p_seconds: seconds,
    p_last_room: at.room.id,
    p_reached_end: more.end ?? false,
    p_rooms: [{ id: at.room.id, seconds }],
    p_pieces: more.pieces ?? [],
  });
const visits = (at: Artist) =>
  server.from("museum_visits").select("seconds, reached_end").eq("museum_id", at.museum.id).order("seconds").then(must);

test("one visitor counts once a day, however often they come back", async () => {
  const me = await artist();
  const who = someone();
  for (let i = 0; i < 3; i++) await server.rpc("record_visit", { p_museum: me.museum.id, p_visitor: who });
  await server.rpc("record_visit", { p_museum: me.museum.id, p_visitor: someone() });
  assert.equal((await visits(me)).length, 2);
});

test("a stay adds up, needs a visit first, and keeps out other museums' pieces", async () => {
  const [me, other] = await Promise.all([artist(), artist()]);
  const who = someone();
  await stay(me, who, 30);
  assert.deepEqual(await visits(me), [], "a stay without a visit made one");

  await server.rpc("record_visit", { p_museum: me.museum.id, p_visitor: who });
  await stay(me, who, 30, { pieces: [{ id: me.pieces[0].id, seconds: 12 }, { id: other.pieces[0].id, seconds: 18 }] });
  await stay(me, who, 20, { pieces: [{ id: me.pieces[0].id, seconds: 5 }], end: true });
  assert.deepEqual(await visits(me), [{ seconds: 50, reached_end: true }]);

  const kept = must(await server.from("museum_stays").select("artwork_id, seconds").eq("museum_id", me.museum.id).not("artwork_id", "is", null));
  assert.deepEqual(kept, [{ artwork_id: me.pieces[0].id, seconds: 17 }]);
});

test("nobody stays longer than four hours", async () => {
  const me = await artist();
  const who = someone();
  await server.rpc("record_visit", { p_museum: me.museum.id, p_visitor: who });
  for (let i = 0; i < 3; i++) await stay(me, who, 14_400);
  assert.equal((await visits(me))[0].seconds, 14_400);
});

test("the artist gets this week's sums, and only their own", async () => {
  const [me, other] = await Promise.all([artist(), artist()]);
  for (let i = 0; i < 3; i++) await server.rpc("record_visit", { p_museum: me.museum.id, p_visitor: someone() });
  const week = (at: Artist) => at.db.rpc("studio_week_stats").then(must) as Promise<{ visitors: number }>;
  assert.equal((await week(me)).visitors, 3);
  assert.equal((await week(other)).visitors, 0);
});
