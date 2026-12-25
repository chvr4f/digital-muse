import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { arMode, arSize, quickLookLink, sceneViewerLink, toGlb, toUsdz } from "@/lib/ar";

/** Not a real picture; the formats only carry its bytes. */
const JPEG = Uint8Array.from({ length: 1001 }, (_, i) => (i * 7) & 255);

describe("a picture's true size", () => {
  it("keeps the image's shape", () => {
    assert.deepEqual(arSize(2, 100, 50), { width: 1, height: 0.5 });
    assert.deepEqual(arSize(2, 100, null), { width: 1, height: 0.5 });
    assert.deepEqual(arSize(2, null, 50), { width: 1, height: 0.5 });
    // the photo is squarer than the size says: it fits inside
    assert.deepEqual(arSize(1, 100, 50), { width: 0.5, height: 0.5 });
  });
  it("is unknown without a size, or with an impossible one", () => {
    assert.equal(arSize(1, null, null), null);
    assert.equal(arSize(1, 0, 0), null);
    assert.equal(arSize(0, 100, 50), null);
    assert.equal(arSize(NaN, 100, 50), null);
    assert.equal(arSize(1, 1, 1), null);
    assert.equal(arSize(1, 99999, null), null);
  });
});

describe("the model for Android", () => {
  const glb = toGlb({ width: 1.2, height: 0.9 }, JPEG);
  const view = new DataView(glb.buffer);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLength)));
  const bin = glb.subarray(20 + jsonLength + 8);

  it("is a well-formed GLB", () => {
    assert.equal(new TextDecoder().decode(glb.subarray(0, 4)), "glTF");
    assert.equal(view.getUint32(8, true), glb.length);
    assert.equal(jsonLength % 4, 0);
    assert.equal(view.getUint32(20 + jsonLength, true), bin.length);
    assert.equal(json.buffers[0].byteLength, bin.length);
  });
  it("carries the picture untouched", () => {
    const at = json.bufferViews[json.images[0].bufferView];
    assert.deepEqual(bin.slice(at.byteOffset, at.byteOffset + at.byteLength), JPEG);
  });
  it("measures what it should, in metres, standing on the ground with its back to the wall", () => {
    const [, back] = [json.accessors[0], json.accessors[4]];
    assert.deepEqual(back.min.map((n: number) => +n.toFixed(3)), [-0.6, 0, 0]);
    assert.deepEqual(back.max.map((n: number) => +n.toFixed(3)), [0.6, 0.9, 0.025]);
  });
  it("only points at corners that exist, and every side faces outwards", () => {
    for (const p of json.meshes[0].primitives) {
      const read = (i: number) => {
        const a = json.accessors[i];
        const start = bin.byteOffset + json.bufferViews[a.bufferView].byteOffset + (a.byteOffset ?? 0);
        const n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3 } as Record<string, number>)[a.type];
        const bytes = glb.buffer.slice(start, start + n * (a.componentType === 5126 ? 4 : 2));
        return a.componentType === 5126 ? new Float32Array(bytes) : new Uint16Array(bytes);
      };
      const [pos, normal, index] = [read(p.attributes.POSITION), read(p.attributes.NORMAL), read(p.indices)];
      assert.ok(Math.max(...index) < pos.length / 3);
      for (let t = 0; t < index.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => Array.from(pos.slice(index[t + k] * 3, index[t + k] * 3 + 3)));
        const u = b.map((v, i) => v - a[i]);
        const w = c.map((v, i) => v - a[i]);
        const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const n = Array.from(normal.slice(index[t] * 3, index[t] * 3 + 3));
        assert.ok(cross.reduce((s, v, i) => s + v * n[i], 0) > 0, `triangle ${t / 3}`);
      }
    }
  });
});

describe("the model for iPhones", () => {
  const usdz = toUsdz({ width: 1.2, height: 0.9 }, JPEG);
  const view = new DataView(usdz.buffer);

  it("puts the scene first, everything stored as it is, each file on a 64-byte boundary", () => {
    let at = 0;
    const names: string[] = [];
    while (view.getUint32(at, true) === 0x04034b50) {
      const [size, nameLength, extra] = [view.getUint32(at + 18, true), view.getUint16(at + 26, true), view.getUint16(at + 28, true)];
      assert.equal(view.getUint16(at + 8, true), 0);
      const start = at + 30 + nameLength + extra;
      assert.equal(start % 64, 0);
      names.push(new TextDecoder().decode(usdz.subarray(at + 30, at + 30 + nameLength)));
      at = start + size;
    }
    assert.deepEqual(names, ["canvas.usda", "textures/picture.jpg"]);
  });
});

describe("handing it to the phone", () => {
  const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36";
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15";
  it("knows who it's talking to", () => {
    assert.equal(arMode({ userAgent: ANDROID }, false), "android");
    assert.equal(arMode({ userAgent: ANDROID.replace("Chrome/143.0", "Firefox/140") }, false), "none");
    assert.equal(arMode({ userAgent: IPHONE }, true), "ios");
    assert.equal(arMode({ userAgent: IPHONE }, false), "none");
    // an iPad says it's a Mac, but Macs have no touch screen
    assert.equal(arMode({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 5 }, true), "ios");
    assert.equal(arMode({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 0 }, true), "computer");
  });
  it("writes addresses that survive odd titles", () => {
    const link = sceneViewerLink({
      model: "https://muse.app/m/a/w/1/ar/piece.glb",
      title: "Sea & Sky #3; end",
      page: "https://muse.app/m/a/w/1",
      fallback: "https://muse.app/m/a/w/1#no-ar",
    });
    const [query, intent] = link.split("#Intent;");
    const asked = new URL(query.replace("intent:", "https:")).searchParams;
    assert.equal(asked.get("title"), "Sea & Sky #3; end");
    assert.equal(asked.get("file"), "https://muse.app/m/a/w/1/ar/piece.glb");
    assert.equal(asked.get("resizable"), "false");
    assert.ok(intent.includes("S.browser_fallback_url=https%3A%2F%2Fmuse.app%2Fm%2Fa%2Fw%2F1%23no-ar;end;"));
    assert.equal(
      quickLookLink("/m/a/w/1/ar/piece.usdz", "https://muse.app/m/a/w/1"),
      "/m/a/w/1/ar/piece.usdz#allowsContentScaling=0&canonicalWebPageURL=https%3A%2F%2Fmuse.app%2Fm%2Fa%2Fw%2F1",
    );
  });
});
