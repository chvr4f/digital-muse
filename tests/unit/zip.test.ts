import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { crc32, zip, zipStream } from "@/lib/zip";

const text = (s: string) => new TextEncoder().encode(s);

test("crc32 matches the standard check value", () => {
  assert.equal(crc32(text("123456789")), 0xcbf43926);
});

test("other programs can open the archive, accents and all", async () => {
  const dir = mkdtempSync(join(tmpdir(), "muse-zip-"));
  try {
    const picture = Uint8Array.from({ length: 5000 }, (_, i) => i % 251);
    async function* files() {
      yield { name: "about.txt", data: text("Études") };
      yield { name: "pictures/été.bin", data: picture };
    }
    writeFileSync(join(dir, "a.zip"), Buffer.from(await new Response(zipStream(files())).arrayBuffer()));
    execFileSync("unzip", ["-tq", join(dir, "a.zip")]);
    execFileSync("unzip", ["-q", join(dir, "a.zip"), "-d", dir]);
    assert.equal(readFileSync(join(dir, "about.txt"), "utf8"), "Études");
    assert.deepEqual(new Uint8Array(readFileSync(join(dir, "pictures/été.bin"))), picture);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("aligned archives start every file on the boundary", () => {
  const bytes = zip([{ name: "model.usda", data: text("#usda 1.0") }, { name: "0/picture.jpg", data: text("jpeg") }], 64);
  const view = new DataView(bytes.buffer);
  let at = 0;
  let seen = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
    assert.equal(start % 64, 0);
    at = start + view.getUint32(at + 18, true);
    seen++;
  }
  assert.equal(seen, 2);
});
