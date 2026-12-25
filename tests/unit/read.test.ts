import assert from "node:assert/strict";
import { test } from "node:test";
import { read } from "@/lib/supabase/read";

test("an empty answer is an answer; a failed one is not", () => {
  assert.equal(read({ data: null, error: null }, "a museum"), null);
  assert.deepEqual(read({ data: [], error: null }, "the rooms"), []);
  assert.throws(() => read({ data: null, error: { message: "fetch failed" } }, "a museum"), /a museum: fetch failed/);
  // counting queries fail without a message
  assert.throws(() => read({ data: null, error: { message: "", code: "PGRST000" } }, "a museum"), /PGRST000/);
});
