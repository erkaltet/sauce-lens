// Spesifikasi upload file langsung per engine (v0.2.1, form-POST-first).
//
// v0.2.0 memakai fetch() dari halaman extension untuk semua engine dan
// gagal "Failed to fetch" di Chrome user (izin host belum ter-grant
// setelah update / site access terbatas), walau endpoint yang sama
// terbukti jalan via curl dari VM. v0.2.1 membalik urutannya:
// - Engine HTML (SauceNAO, IQDB, TinEye, Google Lens): form POST
//   sungguhan target _blank dengan file terlampir. Navigasi browser
//   tidak kena CORS dan tidak butuh izin host.
// - Yandex: form POST ke images/search?rpt=imageview (tanpa format=json)
//   diuji dari VM dan hanya mengembalikan halaman cbir-landing kosong
//   (cbirId kosong, status loading), bukan hasil. Jadi Yandex wajib
//   fetch endpoint JSON lalu parse cbirId. Form fallback TIDAK BOLEH
//   menavigasi ke endpoint JSON — user akan mendarat di JSON mentah
//   (terbukti di Chrome Fide). Bila izin host ditolak, tampilkan
//   instruksi izin, bukan tombol ke JSON.
// - ascii2d: form butuh authenticity_token dari homepage. Token diambil
//   via fetch (butuh izin host ascii2d.net), lalu upload-nya sendiri
//   lewat form POST navigasi supaya Cloudflare bisa diselesaikan di
//   tab hasil. Tanpa token form akan ditolak, jadi tidak ada tombol
//   form tanpa token.
// - trace.moe / SauceNAO-API: fetch API resmi (butuh izin host).
// - Bing: endpoint upload tidak terbukti (404/halaman generik).
//   Fallback jujur: buka Bing Images, tempel manual di sana.

export const UPLOAD_SPECS = {
  saucenao: {
    strategy: "form-post",
    action: "https://saucenao.com/search.php",
    fileField: "file",
    extraFields: { url: "" },
  },
  yandex: {
    strategy: "yandex-json",
    // Hanya untuk fetch(); jangan pernah dipakai sebagai action form.
    action:
      "https://yandex.com/images/search?rpt=imageview&format=json&request=" +
      encodeURIComponent(
        JSON.stringify({ blocks: [{ block: "b-page_type_search-by-image__link" }] })
      ),
    fileField: "upfile",
    extraFields: {},
    uploadPage: "https://yandex.com/images/",
  },
  bing: {
    strategy: "fallback",
    uploadPage: "https://www.bing.com/images",
    reason:
      "Bing tidak punya endpoint upload yang terbukti bisa dipakai extension; buka Bing Images lalu tempel gambarnya manual di sana.",
  },
  tineye: {
    strategy: "form-post",
    action: "https://tineye.com/search",
    fileField: "image",
    extraFields: {},
  },
  iqdb: {
    strategy: "form-post",
    action: "https://iqdb.org/",
    fileField: "file",
    extraFields: {},
  },
  ascii2d: {
    strategy: "ascii2d-token-form",
    action: "https://ascii2d.net/search/file",
    fileField: "file",
    homeUrl: "https://ascii2d.net/",
  },
  tracemoe: { strategy: "api" },
  lens: {
    strategy: "form-post",
    // stcs ditambahkan saat runtime di search.js
    action: "https://lens.google.com/upload",
    fileField: "encoded_image",
    extraFields: {},
  },
};

export function uploadSpec(engineId) {
  return UPLOAD_SPECS[engineId] || null;
}

// Engine yang upload-nya berupa form POST navigasi (tanpa fetch/izin host).
export function isFormPostEngine(engineId) {
  return uploadSpec(engineId)?.strategy === "form-post";
}

const EXT_BY_TYPE = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
  "image/avif": "avif",
};

// Nama file untuk FormData: gambar paste dari clipboard sering tidak punya
// nama/ekstensi, dan sebagian engine menolak file tanpa ekstensi.
export function fileNameFor(file) {
  const name = (file && file.name) || "";
  if (/\.[A-Za-z0-9]{2,5}$/.test(name)) return name;
  const ext = EXT_BY_TYPE[file && file.type] || "png";
  return name ? `${name}.${ext}` : `gambar.${ext}`;
}

export function buildUploadForm(engineId, file, extra = {}) {
  const spec = uploadSpec(engineId);
  if (!spec || !spec.fileField) {
    throw new Error(`Engine ${engineId} tidak mendukung upload file langsung.`);
  }
  const form = new FormData();
  for (const [k, v] of Object.entries(spec.extraFields || {})) form.append(k, v);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  form.append(spec.fileField, file, fileNameFor(file));
  return form;
}

// Respons JSON Yandex: blocks[0].params.{cbirId, originalImageUrl}
export function parseYandexUpload(data) {
  const params = data?.blocks?.[0]?.params || {};
  if (!params.cbirId) return null;
  return {
    cbirId: String(params.cbirId),
    originalImageUrl: params.originalImageUrl ? String(params.originalImageUrl) : "",
  };
}

export function buildYandexResultUrl(cbirId, originalImageUrl) {
  const q = new URLSearchParams({ rpt: "imageview" });
  if (originalImageUrl) q.set("url", originalImageUrl);
  q.set("cbir_id", cbirId);
  q.set("cbir_page", "search-by-image");
  return `https://yandex.com/images/search?${q.toString()}`;
}

// Token CSRF ascii2d dari homepage (form file_upload adalah form terakhir).
export function extractAscii2dToken(html) {
  const matches = [
    ...String(html).matchAll(/name="authenticity_token" value="([^"]+)"/g),
  ];
  return matches.length ? matches[matches.length - 1][1] : null;
}

export function looksLikeBotCheck(html) {
  return /just a moment|please wait a moment|attention required|checking your browser/i.test(
    String(html).slice(0, 20000)
  );
}
