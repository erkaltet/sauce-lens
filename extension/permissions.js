// Izin host opsional (v0.2.1).
//
// Pelajaran dari v0.2.0: fetch() lintas-origin dari halaman extension
// gagal "Failed to fetch" di Chrome user bila izin host belum benar-benar
// ter-grant (mis. setelah update unpacked yang menambah host_permissions,
// atau site access dibatasi). Karena itu:
// - Engine HTML di-upload lewat form POST navigasi browser (upload.js),
//   yang tidak kena CORS dan tidak butuh izin host sama sekali.
// - Hanya engine yang memang harus fetch (Yandex JSON, token ascii2d,
//   API trace.moe, API SauceNAO bila key terisi) yang butuh izin host,
//   dan izin itu dideklarasikan sebagai optional_host_permissions lalu
//   diminta lewat chrome.permissions.request dalam klik user (popup /
//   tombol coba lagi), bukan diasumsikan sudah ada.

export const FETCH_ORIGINS = {
  // Hanya terisi untuk engine yang jalur file-nya memakai fetch.
  yandex: ["https://yandex.com/*"],
  ascii2d: ["https://ascii2d.net/*"],
  tracemoe: ["https://api.trace.moe/*"],
  // SauceNAO hanya butuh izin bila API key terisi (jalur API);
  // tanpa key ia memakai form POST seperti engine HTML lain.
  saucenao: ["https://saucenao.com/*"],
};

export function originsForEngine(engineId, settings = {}) {
  if (engineId === "saucenao" && !settings.saucenaoApiKey) return [];
  return FETCH_ORIGINS[engineId] ? [...FETCH_ORIGINS[engineId]] : [];
}

export function neededOrigins(engineIds, settings = {}) {
  const out = [];
  for (const id of engineIds || []) {
    for (const origin of originsForEngine(id, settings)) {
      if (!out.includes(origin)) out.push(origin);
    }
  }
  return out;
}

function permissionsApi() {
  return typeof chrome !== "undefined" ? chrome.permissions : null;
}

export async function hasOrigins(origins) {
  if (!origins.length) return true;
  const api = permissionsApi();
  if (!api?.contains) return false;
  try {
    return await api.contains({ origins });
  } catch {
    return false;
  }
}

// Harus dipanggil dalam user gesture (klik). Mengembalikan true bila
// izin akhirnya ter-grant.
export async function requestOrigins(origins) {
  if (!origins.length) return true;
  if (await hasOrigins(origins)) return true;
  const api = permissionsApi();
  if (!api?.request) return false;
  try {
    return await api.request({ origins });
  } catch {
    return false;
  }
}

export function permissionInstruction(origins) {
  const hosts = origins
    .map((o) => o.replace(/^https:\/\//, "").replace(/\/\*$/, ""))
    .join(", ");
  return (
    `izin akses ke ${hosts} belum diberikan. Klik tombol izinkan di baris ini, ` +
    `atau buka chrome://extensions → SauceLens → Details → Site access → ` +
    `izinkan ${hosts}, lalu coba lagi.`
  );
}
