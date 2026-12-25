import assert from "node:assert/strict";
import { test } from "node:test";
import { isPlaceholderName, looksGenerated } from "@/lib/museumName";
import { looksLikeFileName, readiness } from "@/lib/readiness";
import { slugProblem, slugify } from "@/lib/slug";

test("stand-in museum names are refused, real ones aren't", () => {
  for (const name of ["test", "Unk's", "asdf", "xxx", "???", "a", " My Museum "]) assert.ok(isPlaceholderName(name), name);
  for (const name of ["Atelier Noir", "Ortega Studio", "Nina", "美術館", "The Testament"]) assert.ok(!isPlaceholderName(name), name);
});

test("names filled in for a member are spotted", () => {
  for (const name of ["Marta's Museum", "marta1987204", "Rosa’s"]) assert.ok(looksGenerated(name), name);
  for (const name of ["Gallery 21", "Rosa's Winter Garden"]) assert.ok(!looksGenerated(name), name);
});

test("titles that are still file names are spotted", () => {
  for (const t of ["IMG_2041", "001-forest-city", "waterfall.jpg", "forest_city", "a-b-c"]) assert.ok(looksLikeFileName(t), t);
  for (const t of ["Self-portrait", "Forest, 1999", "Untitled no. 4"]) assert.ok(!looksLikeFileName(t), t);
});

test("addresses", () => {
  assert.equal(slugify("Atelier Noir — Études & Co"), "atelier-noir-etudes-and-co");
  assert.equal(slugify("x".repeat(39) + " tail").length <= 40, true);
  assert.equal(slugProblem("rosa-ortega"), null);
  for (const bad of ["ab", "-rosa", "rosa-", "Rosa", "studio", "a".repeat(41)]) assert.ok(slugProblem(bad), bad);
});

test("the checklist counts what's missing and never reports a finished museum as unfinished", () => {
  const work = { title: "Dusk", width_cm: 50, height_cm: 40 };
  const full = readiness({
    museumName: "Ortega Studio", bio: "Hello", avatarUrl: null, contactEmail: "a@b.co", website: null,
    artworkCount: 6, hung: Array(6).fill(work), firstRoomId: "r",
  });
  assert.equal(full.done, full.total);
  assert.deepEqual(full.gaps, []);
  const empty = readiness({
    museumName: "test", bio: " ", avatarUrl: null, contactEmail: null, website: null, artworkCount: 0, hung: [], firstRoomId: null,
  });
  assert.equal(empty.done, 0);
  assert.equal(empty.gaps.length, empty.total);
});
