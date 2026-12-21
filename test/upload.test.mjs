import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UPLOAD_SPECS,
  buildUploadForm,
  parseYandexUpload,
  buildYandexResultUrl,
  extractAscii2dToken,
  looksLikeBotCheck,
  prepareResultHtml,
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

test("HTML hasil dibersihkan dan diberi base", () => {
  const html =
    '<html><head><title>Hasil</title><script>alert(1)</script></head>' +
    '<body><a href="/x" onclick="evil()">x</a>' +
    '<a href="javascript:evil()">y</a><img src="thumb.jpg"></body></html>';
  const out = prepareResultHtml(html, "https://iqdb.org/");
  assert.ok(!out.includes("<script"));
  assert.ok(!out.includes("onclick"));
  assert.ok(!out.includes("javascript:"));
  assert.ok(out.includes('<base href="https://iqdb.org/">'));
  assert.ok(out.includes('src="thumb.jpg"'));
});
