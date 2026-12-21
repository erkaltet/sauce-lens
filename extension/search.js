// Halaman pencarian file (v0.2.1, form-POST-first).
//
// Engine HTML (SauceNAO tanpa key, IQDB, TinEye, Google Lens) di-upload
// lewat form POST navigasi browser dengan file sudah terlampir: tidak
// kena CORS, tidak butuh izin host, captcha bisa diselesaikan di tab
// hasil. Engine yang memang harus fetch (Yandex JSON, token ascii2d,
// API trace.moe/SauceNAO) memeriksa izin host opsional dulu; bila belum
// ter-grant, barisnya menampilkan instruksi izin + tombol izinkan &
// coba lagi, bukan error "Failed to fetch" yang tidak jelas.

import { engineById, normalizeSettings } from "./engines.js";
import {
  uploadSpec,
  buildUploadForm,
  parseYandexUpload,
  buildYandexResultUrl,
  extractAscii2dToken,
  looksLikeBotCheck,
  fileNameFor,
} from "./upload.js";
import {
  originsForEngine,
  hasOrigins,
  requestOrigins,
  permissionInstruction,
} from "./permissions.js";
import { searchSauceNaoFile, searchTraceMoeFile } from "./api.js";
import { takePending } from "./pending.js";

const $ = (id) => document.getElementById(id);
let settings = normalizeSettings(null);
let firstTabOpened = false;
const pendingForms = []; // form siap submit untuk tombol "upload semua"

function statusRow(engine) {
  const row = document.createElement("div");
  row.className = "status-row";
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = engine.name;
  const state = document.createElement("span");
  state.className = "state";
  state.textContent = "menunggu…";
  const action = document.createElement("span");
  action.className = "action";
  row.append(name, state, action);
  $("statuses").append(row);
  return {
    set(text, isError = false) {
      state.textContent = text;
      state.classList.toggle("error", isError);
    },
    action,
  };
}

async function openResultTab(url) {
  const active = !settings.openInBackground && !firstTabOpened;
  firstTabOpened = true;
  await chrome.tabs.create({ url, active });
}

function renderApiResults(results) {
  const box = $("results");
  for (const r of results) {
    const card = document.createElement("div");
    card.className = "result";
    if (r.thumbnail) {
      const img = document.createElement("img");
      img.src = r.thumbnail;
      img.alt = "";
      img.loading = "lazy";
      card.append(img);
    }
    const body = document.createElement("div");
    const sim = document.createElement("span");
    sim.className = "sim";
    sim.textContent = `${r.similarity}% `;
    const engine = document.createElement("span");
    engine.textContent = r.engine;
    const title = document.createElement("div");
    title.className = "title";
    if (r.url) {
      const a = document.createElement("a");
      a.href = r.url;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.textContent = r.title;
      title.append(a);
    } else {
      title.textContent = r.title;
    }
    body.append(sim, engine, title);
    if (r.detail) {
      const detail = document.createElement("div");
      detail.className = "detail";
      detail.textContent = r.detail;
      body.append(detail);
    }
    card.append(body);
    box.append(card);
  }
}

// Form POST sungguhan dengan file sudah terlampir. Ini jalur utama
// engine HTML, bukan cadangan: klik tombol = tab hasil engine itu,
// tanpa tempel ulang dan tanpa izin host.
function makeUploadForm(engine, file, extraFields = {}) {
  const spec = uploadSpec(engine.id);
  const form = document.createElement("form");
  form.method = "POST";
  form.action =
    engine.id === "lens" ? `${spec.action}?stcs=${Date.now()}` : spec.action;
  form.enctype = "multipart/form-data";
  form.target = "_blank";
  form.style.display = "inline";
  for (const [k, v] of Object.entries({ ...(spec.extraFields || {}), ...extraFields })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = k;
    input.value = v;
    form.append(input);
  }
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.name = spec.fileField;
  fileInput.hidden = true;
  const dt = new DataTransfer();
  dt.items.add(new File([file], fileNameFor(file), { type: file.type }));
  fileInput.files = dt.files;
  const button = document.createElement("button");
  button.type = "submit";
  button.className = "ghost";
  button.textContent = `Upload ke ${engine.name} — gambar sudah terlampir`;
  form.append(fileInput, button);
  return form;
}

function addFormButton(row, engine, file, extraFields = {}) {
  const form = makeUploadForm(engine, file, extraFields);
  row.action.append(form);
  pendingForms.push(form);
  updateUploadAllButton();
  return form;
}

function addOpenButton(row, url, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.textContent = label;
  button.addEventListener("click", () => openResultTab(url));
  row.action.append(button);
  return button;
}

// Tombol "izinkan & coba lagi": chrome.permissions.request harus dalam
// klik user, jadi retry-nya menempel di tombol ini.
function addPermissionRetry(row, engine, file, retry) {
  const origins = originsForEngine(engine.id, settings);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.textContent = `Izinkan akses ${engine.name} & coba lagi`;
  button.addEventListener("click", async () => {
    button.disabled = true;
    const granted = await requestOrigins(origins);
    if (!granted) {
      row.set(`izin ditolak — ${permissionInstruction(origins)}`, true);
      button.disabled = false;
      return;
    }
    row.action.innerHTML = "";
    await retry();
  });
  row.action.append(button);
}

function updateUploadAllButton() {
  const box = $("uploadAll");
  if (!box) return;
  box.innerHTML = "";
  if (pendingForms.length < 2) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  button.textContent = `Upload ke ${pendingForms.length} engine form sekaligus`;
  button.addEventListener("click", () => {
    // Satu klik user mencoba submit semua form. Browser bisa memblokir
    // sebagian tab; tombol per engine tetap ada untuk yang terblokir.
    for (const form of pendingForms) form.requestSubmit();
  });
  const note = document.createElement("p");
  note.className = "note";
  note.textContent =
    "Kalau ada tab yang tidak terbuka (diblokir browser), klik tombol upload di baris engine itu — gambarnya sudah terlampir, tidak perlu tempel ulang.";
  box.append(button, note);
}

async function runYandex(engine, file, row) {
  const spec = uploadSpec(engine.id);
  const origins = originsForEngine(engine.id, settings);
  if (!(await hasOrigins(origins))) {
    row.set(permissionInstruction(origins), true);
    addPermissionRetry(row, engine, file, () => runYandex(engine, file, row));
    return;
  }
  row.set("mengupload…");
  try {
    const res = await fetch(spec.action, {
      method: "POST",
      body: buildUploadForm(engine.id, file),
      credentials: "include",
    });
    if (!res.ok) throw new Error(`Yandex menjawab HTTP ${res.status}`);
    const parsed = parseYandexUpload(await res.json());
    if (!parsed) throw new Error("respons Yandex tidak berisi cbir_id");
    await openResultTab(buildYandexResultUrl(parsed.cbirId, parsed.originalImageUrl));
    row.set("berhasil — tab hasil dibuka");
  } catch (err) {
    // Jangan pernah menavigasi ke endpoint JSON sebagai fallback.
    row.set(
      `upload gagal: ${err.message || err}. Coba lagi, atau buka Yandex Images dan tempel gambarnya manual di sana.`,
      true
    );
    addPermissionRetry(row, engine, file, () => runYandex(engine, file, row));
    addOpenButton(row, spec.uploadPage, "Buka Yandex Images (tempel manual)");
  }
}

async function runAscii2d(engine, file, row) {
  const spec = uploadSpec(engine.id);
  const origins = originsForEngine(engine.id, settings);
  if (!(await hasOrigins(origins))) {
    row.set(
      `token ascii2d belum bisa diambil: ${permissionInstruction(origins)}`,
      true
    );
    addPermissionRetry(row, engine, file, () => runAscii2d(engine, file, row));
    return;
  }
  row.set("mengambil token ascii2d…");
  let token = null;
  let failure = "";
  try {
    const home = await fetch(spec.homeUrl, { credentials: "include" });
    const html = await home.text();
    if (!home.ok || looksLikeBotCheck(html)) {
      failure = `ascii2d menjawab HTTP ${home.status} (pemeriksaan anti-bot Cloudflare)`;
    } else {
      token = extractAscii2dToken(html);
      if (!token) failure = "token tidak ditemukan di halaman ascii2d";
    }
  } catch (err) {
    failure = `gagal menghubungi ascii2d (${err.message || err})`;
  }
  if (!token) {
    row.set(
      `${failure}. Buka ascii2d sekali untuk melewati pemeriksaannya, lalu klik coba lagi — gambar tetap terlampir di sini, tidak perlu tempel ulang.`,
      true
    );
    addOpenButton(row, spec.homeUrl, "Buka ascii2d");
    addPermissionRetry(row, engine, file, () => runAscii2d(engine, file, row));
    return;
  }
  row.set("siap — klik tombol upload, gambar sudah terlampir");
  addFormButton(row, engine, file, { utf8: "✓", authenticity_token: token });
}

async function runApi(engine, file, row) {
  const origins = originsForEngine(engine.id, settings);
  if (!(await hasOrigins(origins))) {
    if (engine.id === "saucenao") {
      // Tanpa izin API pun form web SauceNAO tetap jalan tanpa key.
      row.set("izin API belum diberikan — pakai upload form SauceNAO saja");
      addFormButton(row, engine, file);
      return;
    }
    row.set(permissionInstruction(origins), true);
    addPermissionRetry(row, engine, file, () => runApi(engine, file, row));
    return;
  }
  row.set("mengupload…");
  try {
    const results =
      engine.id === "tracemoe"
        ? await searchTraceMoeFile(file)
        : await searchSauceNaoFile(file, settings.saucenaoApiKey);
    renderApiResults(results);
    row.set(results.length ? `${results.length} hasil di bawah` : "tidak ada hasil cocok");
  } catch (err) {
    row.set(`upload gagal: ${err.message || err}`, true);
    if (engine.id === "saucenao") addFormButton(row, engine, file);
    else addPermissionRetry(row, engine, file, () => runApi(engine, file, row));
  }
}

async function runEngine(engine, file) {
  const row = statusRow(engine);
  const spec = uploadSpec(engine.id);
  try {
    if (engine.id === "tracemoe" || (engine.id === "saucenao" && settings.saucenaoApiKey)) {
      await runApi(engine, file, row);
    } else if (!spec || spec.strategy === "fallback") {
      row.set(spec ? spec.reason : "engine tidak mendukung upload file", true);
      if (spec?.uploadPage) {
        addOpenButton(row, spec.uploadPage, `Buka ${engine.name} (tempel manual)`);
      }
    } else if (spec.strategy === "form-post") {
      row.set("siap — klik tombol upload, gambar sudah terlampir");
      addFormButton(row, engine, file);
    } else if (spec.strategy === "yandex-json") {
      await runYandex(engine, file, row);
    } else if (spec.strategy === "ascii2d-token-form") {
      await runAscii2d(engine, file, row);
    }
  } catch (err) {
    row.set(`gagal: ${err.message || err}`, true);
  }
}

async function init() {
  const pending = await takePending();
  if (!pending || !pending.file) {
    $("sub").textContent =
      "Tidak ada gambar yang menunggu. Buka popup SauceLens, tempel gambar, lalu klik Cari sauce.";
    return;
  }
  settings = normalizeSettings(pending.settings);
  const file = pending.file;
  const preview = document.createElement("img");
  preview.src = URL.createObjectURL(file);
  preview.alt = "Gambar yang dicari";
  preview.className = "preview";
  $("preview").append(preview);
  const engines = (pending.engineIds || []).map(engineById).filter(Boolean);
  $("sub").textContent = `Gambar ${fileNameFor(file)} siap dicari di ${engines.length} engine.`;
  for (const engine of engines) {
    await runEngine(engine, file);
  }
}

init();
