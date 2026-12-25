import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { artist, cleanUp, member, must, server, visitor, type Member } from "../setup/stack";

let me: Awaited<ReturnType<typeof artist>>;
let collector: Member;
before(async () => {
  [me, collector] = await Promise.all([artist({ plan: "patron" }), member("Test Collector")]);
});
after(cleanUp);

const someone = () => [randomBytes(32).toString("hex")];
const count = async (table: "admires" | "follows", column: string, id: string) =>
  (await server.from(table).select("*", { count: "exact", head: true }).eq(column as never, id as never)).count;

test("admiring counts once, tells the artist, and can be taken back", async () => {
  const work = me.pieces[0].id;
  must(await collector.db.from("admires").insert({ artwork_id: work }).select());
  assert.ok((await collector.db.from("admires").insert({ artwork_id: work })).error, "admired twice");
  assert.equal(must(await visitor.from("artworks").select("admire_count").eq("id", work).single()).admire_count, 1);
  const bell = must(await me.db.from("notifications").select("type, actor_id").eq("actor_id", collector.id));
  assert.ok(bell.length >= 1);
  await collector.db.from("admires").delete().eq("artwork_id", work);
  assert.equal(must(await visitor.from("artworks").select("admire_count").eq("id", work).single()).admire_count, 0);
});

test("artists can't admire their own work or follow themselves", async () => {
  await me.db.from("admires").insert({ artwork_id: me.pieces[0].id });
  await me.db.from("follows").insert({ artist_id: me.id });
  assert.equal(await count("admires", "user_id", me.id), 0);
  assert.equal(await count("follows", "follower_id", me.id), 0);
});

test("nobody admires or signs in another member's name", async () => {
  await collector.db.from("admires").insert({ artwork_id: me.pieces[1].id, user_id: me.id });
  await collector.db.from("guestbook_entries").insert({ museum_id: me.museum.id, body: "I am the artist", user_id: me.id });
  assert.equal(await count("admires", "user_id", me.id), 0);
  assert.deepEqual(must(await server.from("guestbook_entries").select("id").eq("user_id", me.id)), []);
});

test("following keeps the museum's count right", async () => {
  const followers = async () => must(await visitor.from("museums").select("follower_count").eq("id", me.museum.id).single()).follower_count;
  must(await collector.db.from("follows").insert({ artist_id: me.id }).select());
  assert.equal(await followers(), 1);
  await collector.db.from("follows").delete().eq("artist_id", me.id);
  assert.equal(await followers(), 0);
});

test("the guestbook takes words, not links or markup", async () => {
  const sign = (body: string) => collector.db.from("guestbook_entries").insert({ museum_id: me.museum.id, body }).select();
  must(await sign("The harbour at night stayed with me."));
  assert.ok((await sign("See https://example.test")).error);
  assert.ok((await sign("<b>Loud</b>")).error);
});

test("a guest signs only where the artist lets them, and waits to be let in", async () => {
  const sign = (who = someone()) => server.rpc("sign_as_guest", { p_museum: me.museum.id, p_who: who, p_name: "Ines", p_body: "Lovely light." });
  must(await me.db.from("museums").update({ guest_signatures: false }).eq("id", me.museum.id).select());
  assert.match((await sign()).error?.message ?? "", /guestbook:closed/);

  must(await me.db.from("museums").update({ guest_signatures: true }).eq("id", me.museum.id).select());
  const who = someone();
  assert.equal((await sign(who)).error, null);
  assert.equal((await sign(who)).error, null);
  assert.match((await sign(who)).error?.message ?? "", /rate_limit:guestbook/);
  assert.deepEqual(must(await visitor.from("guestbook_entries").select("id").eq("guest_name", "Ines").eq("museum_id", me.museum.id)), []);
});

test("an enquiry reaches only its artist", async () => {
  const send = (at: string, artwork: string) =>
    server.rpc("send_enquiry", {
      p_museum: at,
      p_artwork: artwork,
      p_user: collector.id,
      p_who: someone(),
      p_name: "Test Collector",
      p_email: "collector@example.test",
      p_message: "Is it still available?",
    });
  assert.equal((await send(me.museum.id, me.pieces[0].id)).error, null);
  assert.equal(must(await me.db.from("enquiries").select("message")).length, 1);
  assert.deepEqual(must(await collector.db.from("enquiries").select("message")), []);
  assert.ok((await visitor.from("enquiries").select("message")).error);

  const free = await artist();
  assert.match((await send(free.museum.id, free.pieces[0].id)).error?.message ?? "", /enquiry:closed/, "not on a free plan");
});

test("letters to Muse are for the back room", async () => {
  const letter = { p_topic: "other" as const, p_name: "Test", p_email: "letters@example.test", p_message: "Hello." };
  const who = someone();
  for (let i = 0; i < 3; i++) assert.equal((await server.rpc("send_contact", { ...letter, p_user: collector.id, p_who: who })).error, null);
  assert.match((await server.rpc("send_contact", { ...letter, p_user: collector.id, p_who: who })).error?.message ?? "", /rate_limit:contact/);
  assert.deepEqual(must(await collector.db.from("contact_messages").select("id")), []);

  const admin = await member("Test Moderator");
  must(await server.from("profiles").update({ is_admin: true }).eq("id", admin.id).select());
  assert.equal(must(await admin.db.from("contact_messages").select("id").eq("user_id", collector.id)).length, 3);
});

test("hiding a museum takes it from everyone but its artist", async () => {
  const admin = await member("Test Moderator");
  must(await server.from("profiles").update({ is_admin: true }).eq("id", admin.id).select());
  const reported = await artist();
  assert.ok((await collector.db.rpc("moderate", { p_target: "museum", p_target_id: reported.museum.id, p_action: "hide" })).error);
  must(await collector.db.from("reports").insert({ target_type: "museum", target_id: reported.museum.id, reason: "Not theirs" }));
  assert.equal((await admin.db.rpc("moderate", { p_target: "museum", p_target_id: reported.museum.id, p_action: "hide" })).error, null);
  assert.deepEqual(must(await visitor.from("museums").select("id").eq("id", reported.museum.id)), []);
  assert.equal(must(await reported.db.from("museums").select("id").eq("id", reported.museum.id)).length, 1);
});
