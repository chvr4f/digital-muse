import assert from "node:assert/strict";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";

/** The running site to test: `npm run build && npm start` first, or point BASE_URL elsewhere. */
export const BASE = process.env.BASE_URL ?? "http://localhost:3000";

const CI = Boolean(process.env.CI);

let browser: Promise<Browser> | undefined;
const problems: string[] = [];

/** The 3D needs WebGL: the graphics card here, drawn in software on a CI machine. */
const open = () =>
  chromium.launch(
    CI
      ? { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }
      : { channel: "chrome", args: ["--use-angle=metal", "--ignore-gpu-blocklist"] },
  );

/** A fresh visitor: own cookies, and everything the page complains about is kept for `noProblems`. */
export async function newPage(options: BrowserContextOptions = {}): Promise<Page> {
  browser ??= open();
  const context = await (await browser).newContext({ baseURL: BASE, viewport: { width: 1280, height: 860 }, ...options });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${new URL(page.url()).pathname}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`${new URL(page.url()).pathname}: ${e.message}`));
  return page;
}

export async function signIn(page: Page, { email, password }: { email: string; password: string }, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Nothing in the browser's console since the last call, apart from what the test expected. */
export function noProblems(expected?: RegExp) {
  const found = problems.splice(0).filter((p) => !expected?.test(p));
  assert.deepEqual(found, []);
}

export async function fitsTheScreen(page: Page) {
  const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(content <= screen, `${page.url()} is ${content}px wide on a ${screen}px screen`);
}

export async function closeBrowser() {
  await (await browser)?.close();
  browser = undefined;
}

/** Tries until it holds: what a page shows at once, the server may still be writing down. */
export async function soon(check: () => Promise<void>, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > end) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}
