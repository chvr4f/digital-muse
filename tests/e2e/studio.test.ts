import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Page } from "playwright";
import { artist, cleanUp, must, server } from "../setup/stack";
import { BASE, closeBrowser, fitsTheScreen, newPage, noProblems, signIn } from "../setup/browser";

const PICTURE = `${BASE}/models/paintings/turner_venice.jpg`;
let me: Awaited<ReturnType<typeof artist>>;
let page: Page;

before(async () => {
  me = await artist({ plan: "curator", works: 3, picture: PICTURE });
  page = await newPage();
  await signIn(page, me, "/studio");
});
after(async () => {
  await closeBrowser();
  await cleanUp();
});

test("every page of the Studio opens", async () => {
  for (const path of ["", "/artworks", "/rooms", `/rooms/${me.room.id}`, "/visitors", "/enquiries", "/guestbook", "/share", "/following", "/settings"]) {
    const response = await page.goto(`/studio${path}`);
    assert.equal(response?.status(), 200, path);
    // some headings are for screen readers only
    await page.locator("h1").first().waitFor({ state: "attached", timeout: 8000 }).catch(() => assert.fail(`${path || "/"} has no heading`));
    assert.equal(await page.locator("h1").count(), 1, `${path || "/"} headings`);
    await fitsTheScreen(page);
  }
  noProblems();
});

test("a title changed in the Studio is what visitors read", async () => {
  await page.goto(`/studio/artworks?edit=${me.pieces[0].id}`);
  const title = page.getByLabel("Title", { exact: true });
  await title.fill("Grey Morning");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(must(await server.from("artworks").select("title").eq("id", me.pieces[0].id).single()).title, "Grey Morning");
  const visit = await fetch(`${BASE}/m/${me.slug}?as=page`);
  assert.match(await visit.text(), /Grey Morning/);
  noProblems();
});

test("closing the doors closes them", async () => {
  must(await me.db.from("museums").update({ is_published: false }).eq("id", me.museum.id).select());
  assert.equal((await fetch(`${BASE}/m/${me.slug}`)).status, 404);
});
