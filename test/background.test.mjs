import { test } from "node:test";
import assert from "node:assert/strict";

// Stub chrome API secukupnya untuk menjalankan service worker di node.
const createdMenus = [];
const createdTabs = [];
let clickHandler = null;
let installedHandler = null;

globalThis.chrome = {
  storage: {
    local: {
      get: async () => ({
        defaultEngines: ["saucenao", "yandex"],
        openInBackground: false,
      }),
    },
  },
  contextMenus: {
    removeAll: (cb) => cb(),
    create: (opts) => createdMenus.push(opts),
    onClicked: { addListener: (fn) => (clickHandler = fn) },
  },
  runtime: {
    onInstalled: { addListener: (fn) => (installedHandler = fn) },
    onStartup: { addListener: () => {} },
    getURL: (p) => `chrome-extension://test/${p}`,
  },
  tabs: {
    create: async (opts) => createdTabs.push(opts),
  },
};

await import("../extension/background.js");

test("menu klik kanan terdaftar lengkap", () => {
  installedHandler();
  const ids = createdMenus.map((m) => m.id);
  assert.ok(ids.includes("saucelens-parent"));
  for (const id of [
    "saucenao", "yandex", "bing", "tineye", "iqdb", "ascii2d", "tracemoe", "lens",
  ]) {
    assert.ok(ids.includes(`saucelens-${id}`), id);
  }
  assert.ok(ids.includes("saucelens-all"));
  const parent = createdMenus.find((m) => m.id === "saucelens-parent");
  assert.equal(parent.title, "Cari sauce");
  assert.deepEqual(parent.contexts, ["image"]);
});

test("klik satu engine membuka tab search-by-url yang benar", async () => {
  createdTabs.length = 0;
  await clickHandler({
    menuItemId: "saucelens-saucenao",
    srcUrl: "https://contoh.com/a b.jpg",
  });
  assert.equal(createdTabs.length, 1);
  assert.equal(
    createdTabs[0].url,
    `https://saucenao.com/search.php?url=${encodeURIComponent("https://contoh.com/a b.jpg")}`
  );
  assert.equal(createdTabs[0].active, true);
});

test("Cari di semua membuka engine default, tab pertama aktif", async () => {
  createdTabs.length = 0;
  await clickHandler({
    menuItemId: "saucelens-all",
    srcUrl: "https://contoh.com/x.jpg",
  });
  assert.equal(createdTabs.length, 2);
  assert.ok(createdTabs[0].url.startsWith("https://saucenao.com/"));
  assert.ok(createdTabs[1].url.startsWith("https://yandex.com/"));
  assert.equal(createdTabs[0].active, true);
  assert.equal(createdTabs[1].active, false);
});

test("gambar blob diarahkan ke popup upload", async () => {
  createdTabs.length = 0;
  await clickHandler({
    menuItemId: "saucelens-yandex",
    srcUrl: "blob:https://contoh.com/1234",
  });
  assert.equal(createdTabs.length, 1);
  assert.ok(createdTabs[0].url.includes("popup.html?perlu-file=1"));
});
