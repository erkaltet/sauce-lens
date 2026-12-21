// Halaman pencarian file: gambar yang ditempel/dipilih di popup langsung
// di-upload ke tiap engine terpilih dan tab hasilnya dibuka, tanpa tempel
// ulang. Berjalan sebagai tab biasa (bukan popup) supaya proses upload
// multi-engine tidak terpotong saat tab hasil dibuka.

import { engineById, normalizeSettings } from "./engines.js";
import {
  uploadSpec,
  buildUploadForm,
  parseYandexUpload,
  buildYandexResultUrl,
  extractAscii2dToken,
  looksLikeBotCheck,
  prepareResultHtml,
  fileNameFor,
} from "./upload.js";
import { searchSauceNaoFile, searchTraceMoeFile } from "./api.js";
import { takePending } from "./pending.js";

const $ = (id) => document.getElementById(id);
let settings = normalizeSettings(null);
let firstTabOpened = false;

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

// Tombol cadangan: form POST sungguhan dengan file sudah terlampir.
// Klik user = gesture, jadi tab hasil tidak diblokir popup blocker dan
// captcha/anti-bot bisa diselesaikan di tab itu. Tanpa tempel ulang.
function addFormFallback(row, engine, file, extraFields = {}, label) {
  const spec = uploadSpec(engine.id);
  const form = document.createElement("form");
  form.method = "POST";
  form.action = spec.action;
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
  button.textContent = label || `Upload ke ${engine.name} (klik)`;
  form.append(fileInput, button);
  row.action.append(form);
}

function addOpenFallback(row, url, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.textContent = label;
  button.addEventListener("click", () => openResultTab(url));
  row.action.append(button);
}

async function fetchUpload(engine, file, extraFields = {}) {
  const spec = uploadSpec(engine.id);
  let action = spec.action;
  if (engine.id === "lens") action += `?stcs=${Date.now()}`;
  const res = await fetch(action, {
    method: "POST",
    body: buildUploadForm(engine.id, file, extraFields),
    credentials: "include",
  });
  return res;
}

async function runFetchHtml(engine, file, row) {
  const spec = uploadSpec(engine.id);
  const res = await fetchUpload(engine, file);
  const html = await res.text();
  if (!res.ok || looksLikeBotCheck(html)) {
    throw new Error(
      looksLikeBotCheck(html)
        ? "kena pemeriksaan anti-bot"
        : `menjawab HTTP ${res.status}`
    );
  }
  const blob = new Blob([prepareResultHtml(html, spec.baseUrl)], {
    type: "text/html",
  });
  await openResultTab(URL.createObjectURL(blob));
  row.set("berhasil — tab hasil dibuka");
}

async function runFetchRedirect(engine, file, row) {
  const spec = uploadSpec(engine.id);
  const res = await fetchUpload(engine, file);
  const html = res.ok ? "" : await res.text().catch(() => "");
  if (spec.resultUrlPattern.test(res.url)) {
    await openResultTab(res.url);
    row.set("berhasil — tab hasil dibuka");
    return;
  }
  throw new Error(
    looksLikeBotCheck(html)
      ? "kena pemeriksaan anti-bot"
      : `tidak diarahkan ke halaman hasil (HTTP ${res.status})`
  );
}

async function runYandex(engine, file, row) {
  const res = await fetchUpload(engine, file);
  if (!res.ok) throw new Error(`menjawab HTTP ${res.status}`);
  const parsed = parseYandexUpload(await res.json());
  if (!parsed) throw new Error("respons Yandex tidak berisi cbir_id");
  await openResultTab(buildYandexResultUrl(parsed.cbirId, parsed.originalImageUrl));
  row.set("berhasil — tab hasil dibuka");
}

async function runAscii2d(engine, file, row) {
  const spec = uploadSpec(engine.id);
  let token = null;
  try {
    const home = await fetch(spec.homeUrl, { credentials: "include" });
    token = extractAscii2dToken(await home.text());
  } catch {
    token = null;
  }
  if (!token) {
    row.set("gagal mengambil token ascii2d", true);
    addOpenFallback(row, spec.homeUrl, "Buka ascii2d (upload manual)");
    return;
  }
  const extra = { utf8: "✓", authenticity_token: token };
  try {
    const res = await fetchUpload(engine, file, extra);
    const html = res.ok ? "" : await res.text().catch(() => "");
    if (res.ok && /ascii2d\.net\/search\/(color|bovw)\//.test(res.url)) {
      await openResultTab(res.url);
      row.set("berhasil — tab hasil dibuka");
      return;
    }
    throw new Error(
      looksLikeBotCheck(html)
        ? "kena pemeriksaan anti-bot Cloudflare"
        : `menjawab HTTP ${res.status}`
    );
  } catch (err) {
    row.set(`upload langsung gagal: ${err.message}`, true);
    addFormFallback(row, engine, file, extra, "Upload ke ascii2d (klik)");
  }
}

async function runEngine(engine, file) {
  const row = statusRow(engine);
  const spec = uploadSpec(engine.id);
  row.set("mengupload…");
  try {
    if (engine.id === "tracemoe") {
      const results = await searchTraceMoeFile(file);
      renderApiResults(results);
      row.set(results.length ? `${results.length} hasil di bawah` : "tidak ada hasil cocok");
    } else if (engine.id === "saucenao" && settings.saucenaoApiKey) {
      const results = await searchSauceNaoFile(file, settings.saucenaoApiKey);
      renderApiResults(results);
      row.set(results.length ? `${results.length} hasil di bawah` : "tidak ada hasil cocok");
    } else if (!spec || spec.strategy === "fallback") {
      row.set(spec ? spec.reason : "engine tidak mendukung upload file", true);
      if (spec?.uploadPage) {
        addOpenFallback(row, spec.uploadPage, `Buka ${engine.name} (tempel manual)`);
      }
    } else if (spec.strategy === "yandex-json") {
      await runYandex(engine, file, row);
    } else if (spec.strategy === "ascii2d") {
      await runAscii2d(engine, file, row);
    } else if (spec.strategy === "fetch-html") {
      await runFetchHtml(engine, file, row);
    } else if (spec.strategy === "fetch-redirect") {
      await runFetchRedirect(engine, file, row);
    }
  } catch (err) {
    row.set(`upload langsung gagal: ${err.message || err}`, true);
    if (spec?.fileField) addFormFallback(row, engine, file);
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
  const engines = (pending.engineIds || [])
    .map(engineById)
    .filter(Boolean);
  $("sub").textContent = `Meng-upload ${fileNameFor(file)} ke ${engines.length} engine…`;
  // Berurutan supaya tab hasil tidak berebut fokus dan status terbaca.
  for (const engine of engines) {
    await runEngine(engine, file);
  }
  $("sub").textContent = "Selesai. Hasil tiap engine ada di tab masing-masing / di bawah.";
}

init();
