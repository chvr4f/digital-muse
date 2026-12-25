import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanIntro } from "@/lib/ai/clean";
import { formatPrice } from "@/lib/money";
import { fromCm, readSize, sizeLine, sizeText, toCm } from "@/lib/units";

test("prices are written whole, in the museum's currency", () => {
  assert.equal(formatPrice(1200, "USD"), "$1,200");
  assert.equal(formatPrice(1200.5, "EUR"), "€1,200.50");
  assert.equal(formatPrice(1200, "MAD"), "MAD 1,200");
  assert.equal(formatPrice(9.99, "nonsense"), "$9.99");
});

test("sizes are written in the museum's units", () => {
  assert.equal(sizeLine(120, 90, "cm"), "120 × 90 cm");
  assert.equal(sizeLine(120, 90, "in"), "47.2 × 35.4 in");
  assert.equal(sizeLine(120, null, "cm"), null);
});

test("inches come back as they were typed", () => {
  for (let inches = 0.5; inches < 200; inches += 0.5) assert.equal(fromCm(toCm(inches, "in"), "in"), inches);
});

test("a size nobody touched is never nudged by the units", () => {
  for (const cm of [80, 33.3, 121.9, 0.4]) assert.equal(readSize(sizeText(cm, "in"), cm, "in"), cm);
  assert.equal(readSize("", 80, "cm"), null);
  assert.equal(readSize("12,5", null, "cm"), 12.5);
  assert.equal(readSize("10", null, "in"), 25.4);
  assert.ok(Number.isNaN(readSize("big", null, "cm")));
});

test("a drafted introduction keeps whole sentences and no links", () => {
  const fine = "These paintings were made by one window over a winter. The light in them moves from grey to gold.";
  assert.equal(cleanIntro(fine), fine);
  assert.equal(cleanIntro(`${fine} Visit www.example.com today.`), fine);
  assert.equal(cleanIntro("Too short."), null);
  assert.ok(cleanIntro(`${fine} ${"A long sentence that goes on about the room and its colours. ".repeat(30)}`)!.length <= 600);
});
