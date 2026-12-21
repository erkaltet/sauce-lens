import { ENGINES, buildSearchUrl, engineById, isPublicHttpUrl, normalizeSettings } from "./engines.js";
import { searchSauceNaoFile, searchTraceMoeFile } from "./api.js";

const $ = (id) => document.getElementById(id);
const enginesBox = $("engines");
const msg = $("msg");
const resultsBox = $("results");
let settings = normalizeSettings(null);
let pickedFile = null;

function setMsg(text, isError = false) {
  msg.textContent = text;
  msg.className = isError ? "msg error" : "msg";
}

function renderEngines() {
  enginesBox.innerHTML = "";
  for (const engine of ENGINES) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = engine.id;
    box.checked = settings.defaultEngines.includes(engine.id);
    const text = document.createElement("span");
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = engine.name;
    const hint = document.createElement("span");
    hint.className = "hint";
    hint.textContent = engine.hint;
    text.append(name, hint);
    label.append(box, text);
    enginesBox.append(label);
  }
}

function selectedEngines() {
  return [...enginesBox.querySelectorAll("input:checked")].map((b) => b.value);
}

function setFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    setMsg("File itu bukan gambar.", true);
    return;
  }
  pickedFile = file;
  $("imageUrl").value = "";
  const drop = $("drop");
  drop.innerHTML = "";
  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);
  img.alt = "Gambar terpilih";
  const caption = document.createElement("span");
  caption.textContent = `${file.name || "gambar dari clipboard"} — klik untuk ganti`;
  drop.append(img, caption);
  setMsg("");
}

function renderResults(results) {
  resultsBox.innerHTML = "";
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
    resultsBox.append(card);
  }
}

async function openTabs(urls) {
  let first = true;
  for (const url of urls) {
    await chrome.tabs.create({ url, active: !settings.openInBackground && first });
    first = false;
  }
}

async function searchByUrl(imageUrl, engineIds) {
  await openTabs(engineIds.map((id) => buildSearchUrl(id, imageUrl)));
  setMsg(`Membuka ${engineIds.length} tab pencarian…`);
}

async function searchByFile(file, engineIds) {
  const jobs = [];
  const notes = [];
  for (const id of engineIds) {
    const engine = engineById(id);
    if (engine.fileApi === "tracemoe") {
      jobs.push(searchTraceMoeFile(file));
    } else if (engine.fileApi === "saucenao") {
      if (settings.saucenaoApiKey) {
        jobs.push(searchSauceNaoFile(file, settings.saucenaoApiKey));
      } else {
        notes.push("SauceNAO dilewati: API key belum diisi di Pengaturan.");
      }
    } else {
      notes.push(`${engine.name} butuh URL publik; halaman upload-nya dibuka.`);
      await openTabs([engine.uploadPage]);
    }
  }
  if (!jobs.length) {
    setMsg(notes.join(" ") || "Tidak ada engine yang bisa mencari file lokal.", true);
    return;
  }
  setMsg("Mencari…");
  const settled = await Promise.allSettled(jobs);
  const results = [];
  const errors = [];
  for (const s of settled) {
    if (s.status === "fulfilled") results.push(...s.value);
    else errors.push(s.reason?.message || String(s.reason));
  }
  results.sort((a, b) => b.similarity - a.similarity);
  renderResults(results);
  const parts = [];
  if (results.length) parts.push(`${results.length} hasil ditemukan.`);
  else parts.push("Tidak ada hasil yang cocok.");
  parts.push(...notes, ...errors);
  setMsg(parts.join(" "), errors.length > 0 && !results.length);
}

async function onSearch() {
  const engineIds = selectedEngines();
  if (!engineIds.length) {
    setMsg("Pilih minimal satu engine dulu.", true);
    return;
  }
  const imageUrl = $("imageUrl").value.trim();
  const button = $("search");
  button.disabled = true;
  try {
    if (pickedFile) {
      await searchByFile(pickedFile, engineIds);
    } else if (isPublicHttpUrl(imageUrl)) {
      await searchByUrl(imageUrl, engineIds);
    } else {
      setMsg("Isi URL gambar publik (http/https) atau pilih file gambar dulu.", true);
    }
  } catch (err) {
    setMsg(err?.message || String(err), true);
  } finally {
    button.disabled = false;
  }
}

async function init() {
  settings = normalizeSettings(await chrome.storage.local.get(null));
  renderEngines();
  if (new URLSearchParams(location.search).get("perlu-file")) {
    setMsg("Gambar tadi tidak punya URL publik. Upload file-nya di sini ya.", true);
  }
}

$("search").addEventListener("click", onSearch);
$("imageUrl").addEventListener("keydown", (e) => {
  if (e.key === "Enter") onSearch();
});
$("imageUrl").addEventListener("input", () => {
  if ($("imageUrl").value.trim()) pickedFile = null;
});
$("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

const drop = $("drop");
drop.addEventListener("click", () => $("fileInput").click());
drop.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") $("fileInput").click();
});
$("fileInput").addEventListener("change", (e) => setFile(e.target.files[0]));
for (const eventName of ["dragover", "dragenter"]) {
  drop.addEventListener(eventName, (e) => {
    e.preventDefault();
    drop.classList.add("drag");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  drop.addEventListener(eventName, (e) => {
    e.preventDefault();
    drop.classList.remove("drag");
  });
}
drop.addEventListener("drop", (e) => setFile(e.dataTransfer.files[0]));
document.addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])][0];
  if (file) setFile(file);
});

init();
