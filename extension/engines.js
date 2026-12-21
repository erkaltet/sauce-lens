// Definisi engine reverse image search dan pembuat URL-nya.
// Format endpoint search-by-url diverifikasi dari dokumentasi/sumber publik
// masing-masing layanan (Desember 2026). Lihat README untuk catatan batasan.

const enc = encodeURIComponent;

export const ENGINES = [
  {
    id: "saucenao",
    name: "SauceNAO",
    hint: "Artwork anime, fanart, manga, doujin",
    // Web: search.php?url= ; API file: POST multipart ke search.php (butuh api_key)
    searchByUrl: (u) => `https://saucenao.com/search.php?url=${enc(u)}`,
    uploadPage: "https://saucenao.com/",
    fileApi: "saucenao",
  },
  {
    id: "yandex",
    name: "Yandex Images",
    hint: "Gambar umum, mirip-mirip, mirror",
    searchByUrl: (u) => `https://yandex.com/images/search?rpt=imageview&url=${enc(u)}`,
    uploadPage: "https://yandex.com/images/",
    fileApi: null,
  },
  {
    id: "bing",
    name: "Bing Visual",
    hint: "Foto, produk, gambar umum",
    searchByUrl: (u) => `https://www.bing.com/images/searchbyimage?cbir=sbi&imgurl=${enc(u)}`,
    uploadPage: "https://www.bing.com/images",
    fileApi: null,
  },
  {
    id: "tineye",
    name: "TinEye",
    hint: "Salinan persis, yang paling tua",
    searchByUrl: (u) => `https://tineye.com/search?url=${enc(u)}`,
    uploadPage: "https://tineye.com/",
    fileApi: null,
  },
  {
    id: "iqdb",
    name: "IQDB",
    hint: "Booru anime",
    searchByUrl: (u) => `https://iqdb.org/?url=${enc(u)}`,
    uploadPage: "https://iqdb.org/",
    fileApi: null,
  },
  {
    id: "ascii2d",
    name: "ascii2d",
    hint: "Ilustrasi Jepang, Pixiv/X",
    // ascii2d memakai path-style: /search/url/<url-encoded>
    searchByUrl: (u) => `https://ascii2d.net/search/url/${enc(u)}`,
    uploadPage: "https://ascii2d.net/",
    fileApi: null,
  },
  {
    id: "tracemoe",
    name: "trace.moe",
    hint: "Screenshot anime: judul, episode, timestamp",
    searchByUrl: (u) => `https://trace.moe/?url=${enc(u)}`,
    uploadPage: "https://trace.moe/",
    fileApi: "tracemoe",
  },
  {
    id: "lens",
    name: "Google Lens",
    hint: "Umum; SafeSearch akun tetap berlaku",
    searchByUrl: (u) => `https://lens.google.com/uploadbyurl?url=${enc(u)}`,
    uploadPage: "https://lens.google.com/",
    fileApi: null,
  },
];

export const ENGINE_IDS = ENGINES.map((e) => e.id);

export function engineById(id) {
  return ENGINES.find((e) => e.id === id) || null;
}

export function isPublicHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function buildSearchUrl(engineId, imageUrl) {
  const engine = engineById(engineId);
  if (!engine) throw new Error(`Engine tidak dikenal: ${engineId}`);
  if (!isPublicHttpUrl(imageUrl)) {
    throw new Error("URL gambar harus http/https yang bisa diakses publik.");
  }
  return engine.searchByUrl(imageUrl);
}

export const DEFAULT_SETTINGS = {
  saucenaoApiKey: "",
  defaultEngines: ["saucenao", "yandex", "iqdb", "ascii2d"],
  openInBackground: false,
};

export function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  s.saucenaoApiKey = typeof s.saucenaoApiKey === "string" ? s.saucenaoApiKey.trim() : "";
  const picked = Array.isArray(s.defaultEngines)
    ? s.defaultEngines.filter((id) => ENGINE_IDS.includes(id))
    : [];
  s.defaultEngines = picked.length ? picked : [...DEFAULT_SETTINGS.defaultEngines];
  s.openInBackground = Boolean(s.openInBackground);
  return s;
}
