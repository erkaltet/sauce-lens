import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ENGINES,
  buildSearchUrl,
  isPublicHttpUrl,
  normalizeSettings,
} from "../extension/engines.js";

const IMG = "https://contoh.com/gambar saya.jpg?x=1&y=2";
const ENC = encodeURIComponent(IMG);

const EXPECTED = {
  saucenao: `https://saucenao.com/search.php?url=${ENC}`,
  yandex: `https://yandex.com/images/search?rpt=imageview&url=${ENC}`,
  bing: `https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl=${ENC}`,
  tineye: `https://tineye.com/search?url=${ENC}`,
  iqdb: `https://iqdb.org/?url=${ENC}`,
  ascii2d: `https://ascii2d.net/search/url/${ENC}`,
  tracemoe: `https://trace.moe/?url=${ENC}`,
  lens: `https://lens.google.com/uploadbyurl?url=${ENC}`,
};

test("semua engine punya URL builder yang benar", () => {
  assert.deepEqual(
    ENGINES.map((e) => e.id).sort(),
    Object.keys(EXPECTED).sort()
  );
  for (const [id, url] of Object.entries(EXPECTED)) {
    assert.equal(buildSearchUrl(id, IMG), url, id);
  }
});

test("URL gambar ter-encode penuh, tidak bocor jadi parameter lain", () => {
  for (const engine of ENGINES) {
    const url = buildSearchUrl(engine.id, IMG);
    assert.ok(!url.includes("gambar saya"), engine.id);
    assert.ok(url.includes(ENC), engine.id);
  }
});

test("menolak URL non-publik dan engine tak dikenal", () => {
  assert.equal(isPublicHttpUrl("https://a.com/x.jpg"), true);
  assert.equal(isPublicHttpUrl("data:image/png;base64,AAAA"), false);
  assert.equal(isPublicHttpUrl("blob:https://a.com/123"), false);
  assert.equal(isPublicHttpUrl("file:///tmp/x.jpg"), false);
  assert.equal(isPublicHttpUrl("bukan url"), false);
  assert.throws(() => buildSearchUrl("saucenao", "data:image/png;base64,AAAA"));
  assert.throws(() => buildSearchUrl("ngasal", IMG));
});

test("normalizeSettings membersihkan nilai rusak", () => {
  const s = normalizeSettings({
    saucenaoApiKey: "  abc  ",
    defaultEngines: ["yandex", "ngasal"],
    openInBackground: 1,
  });
  assert.equal(s.saucenaoApiKey, "abc");
  assert.deepEqual(s.defaultEngines, ["yandex"]);
  assert.equal(s.openInBackground, true);

  const kosong = normalizeSettings({ defaultEngines: [] });
  assert.ok(kosong.defaultEngines.length > 0);
  assert.equal(normalizeSettings(null).saucenaoApiKey, "");
});

test("manifest MV3 valid dan permission minimal", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8")
  );
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, "SauceLens");
  assert.equal(manifest.version, "0.2.1");
  assert.deepEqual(manifest.permissions.sort(), ["contextMenus", "storage"]);
  // v0.2.1: tidak ada host_permissions wajib. Engine form POST tidak
  // butuh izin host; engine fetch memakai optional yang diminta saat klik.
  assert.equal(manifest.host_permissions, undefined);
  assert.deepEqual(manifest.optional_host_permissions.sort(), [
    "https://api.trace.moe/*",
    "https://ascii2d.net/*",
    "https://saucenao.com/*",
    "https://yandex.com/*",
  ]);
  assert.equal(manifest.background.service_worker, "background.js");
  assert.equal(manifest.action.default_popup, "popup.html");
});
