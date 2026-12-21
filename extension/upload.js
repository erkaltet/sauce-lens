// Spesifikasi upload file langsung per engine (v0.2.0).
// Endpoint diverifikasi dengan tes POST nyata dari VM memakai gambar netral
// (21 Des 2026):
// - IQDB: POST file -> 200 HTML hasil. Terbukti.
// - SauceNAO form web: POST file ke search.php -> 200 HTML hasil, tanpa key.
//   Terbukti. (API dengan key tetap dipakai bila key terisi.)
// - Yandex: POST upfile format=json -> JSON berisi cbirId. Terbukti.
// - Google Lens: POST encoded_image -> 302 ke google.com/search hasil.
//   Terbukti.
// - ascii2d: form butuh authenticity_token dari homepage; POST dari IP VM
//   kena Cloudflare 403 "Just a moment". Form navigation di browser user
//   adalah fallback-nya (gambar sudah terlampir, tidak tempel ulang).
// - TinEye: POST image; dari IP VM 403 bot-check "Please wait a moment".
//   Form navigation di browser user adalah fallback-nya.
// - Bing: endpoint upload yang dikenal menjawab 404 / halaman generik,
//   tidak terbukti. Fallback jujur: buka Bing Images, tempel manual.
// - trace.moe: API resmi, sudah jalan sejak v0.1.

export const UPLOAD_SPECS = {
  saucenao: {
    strategy: "fetch-html",
    action: "https://saucenao.com/search.php",
    fileField: "file",
    extraFields: { url: "" },
    baseUrl: "https://saucenao.com/",
  },
  yandex: {
    strategy: "yandex-json",
    action:
      "https://yandex.com/images/search?rpt=imageview&format=json&request=" +
      encodeURIComponent(
        JSON.stringify({ blocks: [{ block: "b-page_type_search-by-image__link" }] })
      ),
    fileField: "upfile",
    extraFields: {},
  },
  bing: {
    strategy: "fallback",
    uploadPage: "https://www.bing.com/images",
    reason:
      "Bing tidak punya endpoint upload yang terbukti bisa dipakai extension; buka Bing Images lalu tempel gambarnya manual di sana.",
  },
  tineye: {
    strategy: "fetch-redirect",
    action: "https://tineye.com/search",
    fileField: "image",
    extraFields: {},
    resultUrlPattern: /^https:\/\/tineye\.com\/search\/[A-Za-z0-9]+/,
  },
  iqdb: {
    strategy: "fetch-html",
    action: "https://iqdb.org/",
    fileField: "file",
    extraFields: {},
    baseUrl: "https://iqdb.org/",
  },
  ascii2d: {
    strategy: "ascii2d",
    action: "https://ascii2d.net/search/file",
    fileField: "file",
    homeUrl: "https://ascii2d.net/",
  },
  tracemoe: { strategy: "api" },
  lens: {
    strategy: "fetch-redirect",
    // stcs ditambahkan saat runtime di search.js
    action: "https://lens.google.com/upload",
    fileField: "encoded_image",
    extraFields: {},
    resultUrlPattern: /^https:\/\/www\.google\.com\/search\?/,
  },
};

export function uploadSpec(engineId) {
  return UPLOAD_SPECS[engineId] || null;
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
  const q = new URLSearchParams({
    rpt: "imageview",
    cbir_id: cbirId,
    cbir_page: "search-by-image",
  });
  if (originalImageUrl) q.set("url", originalImageUrl);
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

// Siapkan HTML hasil engine untuk dibuka sebagai tab blob: buang script/
// iframe/object dan pasang <base> supaya link & gambar relatif tetap jalan.
export function prepareResultHtml(html, baseUrl) {
  let out = String(html)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, "")
    .replace(/<(object|embed)\b[^>]*>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "$1=$2#$2");
  const base = `<base href="${baseUrl}">`;
  if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/<head[^>]*>/i, (m) => m + base);
  } else {
    out = base + out;
  }
  return out;
}
