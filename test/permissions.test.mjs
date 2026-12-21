import { test } from "node:test";
import assert from "node:assert/strict";
import {
  originsForEngine,
  neededOrigins,
  permissionInstruction,
} from "../extension/permissions.js";

test("hanya engine fetch yang butuh izin host", () => {
  assert.deepEqual(originsForEngine("iqdb"), []);
  assert.deepEqual(originsForEngine("tineye"), []);
  assert.deepEqual(originsForEngine("lens"), []);
  assert.deepEqual(originsForEngine("bing"), []);
  assert.deepEqual(originsForEngine("yandex"), ["https://yandex.com/*"]);
  assert.deepEqual(originsForEngine("ascii2d"), ["https://ascii2d.net/*"]);
  assert.deepEqual(originsForEngine("tracemoe"), ["https://api.trace.moe/*"]);
  // SauceNAO tanpa key memakai form POST: tidak butuh izin.
  assert.deepEqual(originsForEngine("saucenao", {}), []);
  assert.deepEqual(originsForEngine("saucenao", { saucenaoApiKey: "k" }), [
    "https://saucenao.com/*",
  ]);
});

test("neededOrigins menggabungkan tanpa duplikat", () => {
  assert.deepEqual(
    neededOrigins(["saucenao", "yandex", "iqdb", "ascii2d", "yandex"], {}),
    ["https://yandex.com/*", "https://ascii2d.net/*"]
  );
  assert.deepEqual(neededOrigins([], {}), []);
  assert.deepEqual(neededOrigins(null, {}), []);
});

test("instruksi izin menyebut host dan jalur chrome://extensions", () => {
  const text = permissionInstruction(["https://yandex.com/*"]);
  assert.ok(text.includes("yandex.com"));
  assert.ok(text.includes("chrome://extensions"));
  assert.ok(text.includes("Site access"));
});
