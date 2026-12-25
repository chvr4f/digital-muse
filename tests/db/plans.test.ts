import { after, test } from "node:test";
import assert from "node:assert/strict";
import { PLAN_LIMITS, type PlanSlug } from "@/lib/plans";
import { artist, cleanUp, must, piece, server } from "../setup/stack";

after(cleanUp);

test("the database and the app agree on what each plan holds", async () => {
  for (const plan of Object.keys(PLAN_LIMITS) as PlanSlug[]) {
    for (const kind of ["artworks", "rooms"] as const) {
      const { data, error } = await server.rpc("plan_limit", { tier: plan, kind });
      assert.equal(error, null);
      assert.equal(data, PLAN_LIMITS[plan][kind], `${plan} ${kind}`);
    }
  }
});

test("Resident stops at one room and twenty pieces; Curator doesn't", async () => {
  const [free, paid] = await Promise.all([artist({ works: 0 }), artist({ works: 0, plan: "curator" })]);
  for (const me of [free, paid]) await Promise.all(Array.from({ length: 20 }, (_, i) => piece(me, `Piece ${i}`)));

  const second = (me: typeof free) => me.db.from("rooms").insert({ museum_id: me.museum.id, name: "Second Room" });
  const oneMore = (me: typeof free) => piece(me, "One more");
  assert.match((await second(free)).error?.message ?? "", /plan_limit/);
  await assert.rejects(oneMore(free), { message: /plan_limit/ });
  must(await second(paid).select());
  await oneMore(paid);
});

test("the Visitors report is for Curator and up", async () => {
  const [free, paid] = await Promise.all([artist(), artist({ plan: "curator" })]);
  const refused = await free.db.rpc("visitor_report", { p_days: 28 });
  assert.ok(refused.error ?? refused.data === null);
  assert.ok(must(await paid.db.rpc("visitor_report", { p_days: 28 })));
});
