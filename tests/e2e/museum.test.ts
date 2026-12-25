import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { artist, cleanUp, member, must, server, type Member } from "../setup/stack";
import { BASE, closeBrowser, fitsTheScreen, newPage, noProblems, signIn, soon } from "../setup/browser";

const PICTURE = `${BASE}/models/paintings/turner_venice.jpg`;
let open: Awaited<ReturnType<typeof artist>>;
let closed: Awaited<ReturnType<typeof artist>>;
let collector: Member;

before(async () => {
  [open, closed, collector] = await Promise.all([
    artist({ works: 3, picture: PICTURE }),
    artist({ open: false, picture: PICTURE }),
    member("Test Collector"),
  ]);
});
after(async () => {
  await closeBrowser();
  await cleanUp();
});

test("a visitor walks in and looks at a piece", async () => {
  const page = await newPage();
  await page.goto(`/m/${open.slug}`);
  await page.getByRole("button", { name: "Step inside" }).click();
  await page.locator("[data-stop-counter]").getByText("Stop 2 of 5").waitFor({ state: "attached" });
  await page.getByRole("button", { name: /^Works in this room/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Piece 2/ }).click();
  await page.getByRole("heading", { name: "Piece 2" }).last().waitFor();
  await page.keyboard.press("Escape");
  noProblems();
  await page.context().close();
});

test("a closed museum isn't there for visitors, and is for its artist", async () => {
  assert.equal((await fetch(`${BASE}/m/${closed.slug}`)).status, 404);
  const page = await newPage();
  await signIn(page, closed, `/m/${closed.slug}?as=page`);
  await page.getByText("Private preview: closed to visitors.").waitFor();
  noProblems();
  await page.context().close();
});

test("without JavaScript the museum is still all there", async () => {
  const page = await newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await page.goto(`/m/${open.slug}?as=page`);
  for (const { title } of open.pieces) assert.equal(await page.getByRole("heading", { name: title! }).count(), 1);
  await fitsTheScreen(page);
  await page.context().close();
});

test("a piece has a page of its own, for sharing", async () => {
  const page = await newPage();
  await page.goto(`/m/${open.slug}/w/${open.pieces[0].id}`);
  await page.getByRole("heading", { level: 1, name: "Piece 1" }).waitFor();
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  const answer = await fetch(new URL(new URL(image!).pathname, BASE));
  assert.match(answer.headers.get("content-type") ?? "", /^image\//);
  noProblems();
  await page.context().close();
});

test("a collector signs in, signs the guestbook and follows; the database agrees", async () => {
  const page = await newPage();
  await signIn(page, collector, `/m/${open.slug}?as=page`);
  await page.getByRole("button", { name: /^Follow/ }).click();
  await page.getByRole("button", { name: /^Following/ }).waitFor();
  await page.getByRole("button", { name: "Sign the guestbook" }).click();
  await page.getByPlaceholder(/^A few words for/).fill("The harbour stayed with me.");
  await page.getByRole("button", { name: "Sign", exact: true }).click();
  await page.getByText("The harbour stayed with me.").waitFor();
  noProblems();

  await soon(async () => {
    assert.equal(must(await server.from("follows").select("artist_id").eq("follower_id", collector.id)).length, 1);
    assert.equal(must(await server.from("guestbook_entries").select("body").eq("user_id", collector.id)).length, 1);
  });
  await page.context().close();
});

test("on an artist's own site the museum opens, and signing in moves to Muse", async () => {
  // another address than the site's, as any other site would be
  const site = createServer((_, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`<!doctype html><title>Their site</title><iframe src="${BASE}/m/${open.slug}?as=page" width="1200" height="800"></iframe>`);
  }).listen(0, "127.0.0.1");
  await once(site, "listening");
  const page = await newPage();
  try {
    await page.goto(`http://127.0.0.1:${(site.address() as AddressInfo).port}/`);
    const frame = page.frameLocator("iframe");
    await frame.getByRole("button", { name: /^Follow/ }).click();
    const link = frame.getByRole("dialog").getByRole("link", { name: "Continue on Muse" });
    assert.match((await link.getAttribute("href")) ?? "", /^\/login\?next=/);
    assert.equal(await link.getAttribute("target"), "_blank");
    noProblems();
  } finally {
    await page.context().close();
    site.close();
  }
});
