import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { safeNext, signUpSchema } from "@/lib/validation/auth";
import { plainText } from "@/lib/validation/social";
import { layoutSchema, profileSchema } from "@/lib/validation/studio";
import { newArtworkSchema } from "@/lib/validation/onboarding";

test("after signing in, only paths on this site", () => {
  assert.equal(safeNext("/m/rosa?intent=follow"), "/m/rosa?intent=follow");
  for (const bad of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)", undefined, 4]) {
    assert.equal(safeNext(bad), "/studio");
  }
});

test("guestbook text loses links, markup and hidden characters, and keeps the words", () => {
  assert.equal(plainText("Lovely <b>work</b>"), "Lovely work");
  assert.equal(plainText("see https://spam.example/x now"), "see now");
  assert.equal(plainText("write to me@spam.example please"), "write to please");
  assert.equal(plainText("a\u200Bb\u202E"), "ab");
  assert.equal(plainText("one\r\n\r\n\r\n\r\ntwo"), "one\n\ntwo");
  assert.ok(!/</.test(plainText("<script>alert(1)</script><img src=x")));
  assert.equal(plainText("I love it. So calm!"), "I love it. So calm!");
});

test("a wall can't hold two pieces in one place, nor one piece twice", () => {
  const [a, b, roomId] = [randomUUID(), randomUUID(), randomUUID()];
  const ok = (slots: unknown) => layoutSchema.safeParse({ roomId, slots }).success;
  assert.ok(ok([{ artwork_id: a, wall_slot: 0 }, { artwork_id: b, wall_slot: 22 }]));
  assert.ok(!ok([{ artwork_id: a, wall_slot: 0 }, { artwork_id: b, wall_slot: 0 }]));
  assert.ok(!ok([{ artwork_id: a, wall_slot: 0 }, { artwork_id: a, wall_slot: 1 }]));
  assert.ok(!ok([{ artwork_id: a, wall_slot: 23 }]));
  assert.ok(!ok([{ artwork_id: a, wall_slot: -1 }]));
});

test("websites are http(s) only", () => {
  const site = (website: string) => profileSchema.safeParse({ display_name: "R", bio: "", website });
  assert.equal(site("rosa.art").data?.website, "https://rosa.art");
  assert.equal(site("").data?.website, null);
  for (const bad of ["javascript:alert(1)", "ftp://rosa.art", "https://localhost"]) assert.ok(!site(bad).success, bad);
});

test("sign-up and uploads refuse what the database would", () => {
  assert.ok(!signUpSchema.safeParse({ displayName: "R", email: "r@x.co", password: "short" }).success);
  assert.equal(signUpSchema.parse({ displayName: "R", email: "r@x.co", password: "long enough", plan: "king" }).plan, "resident");
  assert.ok(!newArtworkSchema.safeParse({ id: randomUUID(), ext: "svg", thumbExt: "webp", width: 1, height: 1 }).success);
});
