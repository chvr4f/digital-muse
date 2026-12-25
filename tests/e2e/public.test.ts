import { after, test } from "node:test";
import assert from "node:assert/strict";
import { FAQ } from "@/lib/faq";
import { BASE, closeBrowser, fitsTheScreen, newPage, noProblems } from "../setup/browser";

after(closeBrowser);

const PAGES = ["/museums", "/help", "/contact", "/privacy", "/terms", "/credits", "/login", "/signup", "/join", "/forgot"];

test("the landing page says what Muse is, and its scene starts", async () => {
  const page = await newPage();
  await page.goto("/");
  assert.match((await page.locator("h1").textContent()) ?? "", /Build the museum/);
  await page.locator("canvas").first().waitFor();
  await page.getByRole("link", { name: "Start Your Museum" }).first().waitFor();
  noProblems();
  await page.context().close();
});

test("every public page opens, has one heading, and fits a phone", async () => {
  const page = await newPage({ viewport: { width: 390, height: 844 } });
  for (const path of PAGES) {
    const response = await page.goto(path);
    assert.equal(response?.status(), 200, path);
    assert.equal(await page.locator("h1").count(), 1, `${path} headings`);
    await fitsTheScreen(page);
  }
  noProblems();
  await page.context().close();
});

test("the help page answers", async () => {
  const page = await newPage();
  await page.goto("/help");
  const { q, a } = FAQ[0].questions[0];
  await page.getByText(q).click();
  assert.ok(await page.getByText(a).isVisible());
  await page.context().close();
});

test("an address that isn't there says so with a real 404", async () => {
  for (const path of ["/nothing-here", "/m/no-such-museum-here", "/admin/letters"]) {
    const response = await fetch(BASE + path, { redirect: "manual" });
    // the back room asks a stranger to sign in, and shows a member who isn't an admin nothing
    assert.ok(path.startsWith("/admin") ? [307, 404].includes(response.status) : response.status === 404, `${path} ${response.status}`);
  }
});

test("the Studio asks who you are first", async () => {
  const response = await fetch(`${BASE}/studio/artworks`, { redirect: "manual" });
  assert.equal(response.status, 307);
  assert.match(response.headers.get("location") ?? "", /^(https?:\/\/[^/]+)?\/login/);
});

test("pages carry their guards", async () => {
  const [login, home] = await Promise.all([fetch(`${BASE}/login`), fetch(BASE)]);
  const policy = login.headers.get("content-security-policy") ?? "";
  assert.match(policy, /script-src [^;]*'nonce-/);
  assert.doesNotMatch(policy, /script-src [^;]*'unsafe-inline'/);
  assert.match(policy, /frame-ancestors 'self'/);
  for (const r of [login, home]) assert.equal(r.headers.get("x-content-type-options"), "nosniff");
});

test("the demo can be walked, and read as a page", async () => {
  const page = await newPage();
  await page.goto("/demo");
  await page.getByRole("button", { name: "See it as a page" }).click();
  await page.getByRole("button", { name: /^Look closely/ }).first().click();
  await page.getByRole("dialog").first().waitFor();
  noProblems();
  await page.context().close();
});
