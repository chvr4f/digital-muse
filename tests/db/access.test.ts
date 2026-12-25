import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { artist, cleanUp, member, must, piece, server, visitor, type Member } from "../setup/stack";

type Artist = Awaited<ReturnType<typeof artist>>;
let open: Artist;
let closed: Artist;
let stranger: Member;

before(async () => {
  [open, closed, stranger] = await Promise.all([artist(), artist({ open: false }), member("Stranger")]);
});
after(cleanUp);

test("a visitor sees an open museum, its room and what hangs there", async () => {
  assert.equal(must(await visitor.from("museums").select("id").eq("id", open.museum.id)).length, 1);
  assert.equal(must(await visitor.from("rooms").select("id").eq("museum_id", open.museum.id)).length, 1);
  assert.equal(must(await visitor.from("artworks").select("id").eq("owner_id", open.id)).length, 2);
});

test("nothing of a closed museum shows, to visitors or to other members", async () => {
  for (const db of [visitor, stranger.db]) {
    assert.deepEqual(must(await db.from("museums").select("id").eq("id", closed.museum.id)), []);
    assert.deepEqual(must(await db.from("rooms").select("id").eq("museum_id", closed.museum.id)), []);
    assert.deepEqual(must(await db.from("placements").select("id").eq("room_id", closed.room.id)), []);
    assert.deepEqual(must(await db.from("artworks").select("id").eq("owner_id", closed.id)), []);
  }
});

test("a piece in the library that hangs nowhere stays private in an open museum", async () => {
  const kept = await piece(open, "Not ready");
  assert.deepEqual(must(await visitor.from("artworks").select("id").eq("id", kept.id)), []);
  assert.equal(must(await open.db.from("artworks").select("id").eq("id", kept.id)).length, 1);
});

test("nobody changes or deletes what isn't theirs", async () => {
  const [work] = open.pieces;
  await stranger.db.from("artworks").update({ title: "Mine now" }).eq("id", work.id);
  await stranger.db.from("artworks").delete().eq("id", work.id);
  await stranger.db.from("museums").update({ name: "Mine now" }).eq("id", open.museum.id);
  await stranger.db.from("rooms").delete().eq("id", open.room.id);
  const taken = await stranger.db.rpc("save_room_layout", { p_room: open.room.id, p_layout: [] });
  assert.ok(taken.error, "another member could rehang the room");
  assert.equal(must(await server.from("artworks").select("title").eq("id", work.id).single()).title, "Piece 1");
  assert.equal(must(await server.from("museums").select("name").eq("id", open.museum.id).single()).name, "Test Museum");
  assert.equal(must(await server.from("placements").select("id").eq("room_id", open.room.id)).length, 2);
});

test("members can't hang someone else's piece in their own room", async () => {
  const other = await artist({ works: 0 });
  const { error } = await other.db.rpc("save_room_layout", {
    p_room: other.room.id,
    p_layout: [{ artwork_id: open.pieces[0].id, wall_slot: 0 }],
  });
  assert.ok(error);
});

test("a member can't give themselves a plan, the back room, or followers", async () => {
  await stranger.db.from("profiles").update({ plan: "patron" }).eq("id", stranger.id);
  await stranger.db.from("profiles").update({ is_admin: true }).eq("id", stranger.id);
  await open.db.from("museums").update({ follower_count: 9000 }).eq("id", open.museum.id);
  await open.db.from("artworks").update({ admire_count: 9000 }).eq("id", open.pieces[0].id);
  await closed.db.from("museums").update({ is_hidden: true }).eq("id", closed.museum.id);
  const profile = must(await server.from("profiles").select("plan, is_admin").eq("id", stranger.id).single());
  assert.deepEqual(profile, { plan: "resident", is_admin: false });
  assert.equal(must(await server.from("museums").select("follower_count").eq("id", open.museum.id).single()).follower_count, 0);
  assert.equal(must(await server.from("artworks").select("admire_count").eq("id", open.pieces[0].id).single()).admire_count, 0);
  assert.equal(must(await server.from("museums").select("is_hidden").eq("id", closed.museum.id).single()).is_hidden, false);
});

test("the server's own functions can't be called from a browser", async () => {
  const id = open.museum.id;
  const who = ["0".repeat(64)];
  for (const db of [visitor, stranger.db, open.db]) {
    const answers = await Promise.all([
      db.rpc("record_visit", { p_museum: id, p_visitor: who[0] }),
      db.rpc("record_stay", { p_museum: id, p_visitor: who[0], p_seconds: 5, p_last_room: open.room.id, p_reached_end: false, p_rooms: [], p_pieces: [] }),
      db.rpc("sign_as_guest", { p_museum: id, p_who: who, p_name: "X", p_body: "X" }),
      db.rpc("send_enquiry", { p_museum: id, p_artwork: open.pieces[0].id, p_user: open.id, p_who: who, p_name: "X", p_email: "x@example.test", p_message: "X" }),
      db.rpc("send_contact", { p_user: open.id, p_who: who, p_topic: "other", p_name: "X", p_email: "x@example.test", p_message: "X" }),
      db.rpc("count_guest", { p_who: who, p_action: "x", p_allowed: 1 }),
      db.rpc("refund_ai_allowance", { p_user: open.id, p_action: "ai_suggest" }),
    ]);
    for (const { error } of answers) assert.equal(error?.code, "42501");
  }
});

test("visits, stays and guests' marks can't be read, not even by the artist", async () => {
  assert.ok((await open.db.from("museum_stays").select("*")).error);
  assert.ok((await open.db.from("guest_events").select("*")).error);
  assert.ok((await open.db.from("museum_visits").select("*")).error);
});

test("the account goes with everything in it", async () => {
  const leaving = await artist();
  assert.equal((await server.auth.admin.deleteUser(leaving.id)).error, null);
  assert.deepEqual(must(await server.from("museums").select("id").eq("id", leaving.museum.id)), []);
  assert.deepEqual(must(await server.from("artworks").select("id").eq("owner_id", leaving.id)), []);
  assert.deepEqual(must(await server.from("rooms").select("id").eq("id", leaving.room.id)), []);
});
