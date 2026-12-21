import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UPLOAD_SPECS,
  buildUploadForm,
  parseYandexUpload,
  buildYandexResultUrl,
  extractAscii2dToken,
  looksLikeBotCheck,
  isFormPostEngine,
  fileNameFor,
} from "../extension/upload.js";
import { ENGINE_IDS } from "../extension/engines.js";

const file = new File(["x"], "", { type: "image/png" });

test("semua engine punya strategi upload yang jelas", () => {
  assert.deepEqual(Object.keys(UPLOAD_SPECS).sort(), [...ENGINE_IDS].sort());
  for (const [id, spec] of Object.entries(UPLOAD_SPECS)) {
    assert.ok(spec.strategy, id);
    if (spec.strategy === "fallback") {
      assert.ok(spec.uploadPage && spec.reason, id);
    } else if (spec.strategy !== "api") {
      assert.ok(spec.action.startsWith("https://"), id);
      assert.ok(spec.fileField, id);
    }
  }
  // Bing jujur fallback: endpoint upload-nya tidak terbukti.
  assert.equal(UPLOAD_SPECS.bing.strategy, "fallback");
});

test("v0.2.1 form-POST-first untuk engine HTML, Yandex tetap JSON fetch", () => {
  for (const id of ["saucenao", "iqdb", "tineye", "lens"]) {
    assert.equal(UPLOAD_SPECS[id].strategy, "form-post", id);
    assert.equal(isFormPostEngine(id), true, id);
    // Action form tidak boleh endpoint JSON.
    assert.ok(!UPLOAD_SPECS[id].action.includes("format=json"), id);
  }
  assert.equal(UPLOAD_SPECS.yandex.strategy, "yandex-json");
  assert.equal(isFormPostEngine("yandex"), false);
  assert.equal(UPLOAD_SPECS.ascii2d.strategy, "ascii2d-token-form");
  assert.equal(UPLOAD_SPECS.tracemoe.strategy, "api");
});

test("form upload berisi field file yang benar per engine", () => {
  const expectedField = {
    saucenao: "file",
    yandex: "upfile",
    tineye: "image",
    iqdb: "file",
    ascii2d: "file",
    lens: "encoded_image",
  };
  for (const [id, field] of Object.entries(expectedField)) {
    const form = buildUploadForm(id, file);
    const sent = form.get(field);
    assert.ok(sent, id);
    assert.equal(sent.name, "gambar.png", id);
  }
  // SauceNAO form web menyertakan field url kosong seperti form aslinya.
  assert.equal(buildUploadForm("saucenao", file).get("url"), "");
  // Field tambahan (token ascii2d) ikut terkirim.
  const ascii = buildUploadForm("ascii2d", file, {
    utf8: "✓",
    authenticity_token: "tok",
  });
  assert.equal(ascii.get("authenticity_token"), "tok");
  assert.throws(() => buildUploadForm("bing", file));
});

test("nama file clipboard diberi ekstensi sesuai tipe", () => {
  assert.equal(fileNameFor(new File(["x"], "", { type: "image/jpeg" })), "gambar.jpg");
  assert.equal(fileNameFor(new File(["x"], "foto", { type: "image/webp" })), "foto.webp");
  assert.equal(fileNameFor(new File(["x"], "foto.png", { type: "image/png" })), "foto.png");
});

test("respons Yandex diparsing jadi URL hasil cbir_id", () => {
  const parsed = parseYandexUpload({
    blocks: [
      {
        params: {
          cbirId: "1597691/abc",
          originalImageUrl:
            "https://avatars.mds.yandex.net/get-images-cbir/1597691/abc/orig",
        },
      },
    ],
  });
  assert.equal(parsed.cbirId, "1597691/abc");
  const url = buildYandexResultUrl(parsed.cbirId, parsed.originalImageUrl);
  assert.ok(url.startsWith("https://yandex.com/images/search?"));
  assert.ok(url.includes("cbir_id=1597691%2Fabc"));
  assert.ok(url.includes("cbir_page=search-by-image"));
  assert.equal(parseYandexUpload({ blocks: [] }), null);
  assert.equal(parseYandexUpload(null), null);
});

test("token ascii2d diambil dari form file (yang terakhir)", () => {
  const html =
    '<input type="hidden" name="authenticity_token" value="token-uri" />' +
    '<input type="hidden" name="authenticity_token" value="token-file" />';
  assert.equal(extractAscii2dToken(html), "token-file");
  assert.equal(extractAscii2dToken("<html>tanpa token</html>"), null);
});

test("deteksi halaman anti-bot", () => {
  assert.equal(looksLikeBotCheck("<title>Just a moment...</title>"), true);
  assert.equal(looksLikeBotCheck("<title>TinEye - Please wait a moment.</title>"), true);
  assert.equal(looksLikeBotCheck("<title>Search results</title>"), false);
});

test("URL hasil Yandex format cbir lengkap", () => {
  const url = buildYandexResultUrl(
    "1879261/abc",
    "https://avatars.mds.yandex.net/get-images-cbir/1879261/abc/orig"
  );
  assert.equal(
    url,
    "https://yandex.com/images/search?rpt=imageview" +
      "&url=https%3A%2F%2Favatars.mds.yandex.net%2Fget-images-cbir%2F1879261%2Fabc%2Forig" +
      "&cbir_id=1879261%2Fabc&cbir_page=search-by-image"
  );
});
