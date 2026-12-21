import { ENGINES, buildSearchUrl, isPublicHttpUrl, normalizeSettings } from "./engines.js";
import { neededOrigins, requestOrigins } from "./permissions.js";
import { savePending } from "./pending.js";

const $ = (id) => document.getElementById(id);
const enginesBox = $("engines");
const msg = $("msg");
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
  // Serahkan file ke halaman search (tab biasa) supaya upload multi-engine
  // tidak terpotong saat popup tertutup. Gambar langsung di-upload ke tiap
  // engine terpilih di sana, tanpa tempel ulang.
  await savePending({ file, engineIds, settings, createdAt: Date.now() });
  await chrome.tabs.create({ url: chrome.runtime.getURL("search.html") });
  setMsg("Membuka halaman pencarian…");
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
      // Minta izin host engine fetch (Yandex/ascii2d/trace.moe/API
      // SauceNAO) selagi masih dalam klik user ini. Bila ditolak,
      // halaman pencarian menampilkan instruksi izin per engine;
      // engine form POST tetap jalan tanpa izin.
      await requestOrigins(neededOrigins(engineIds, settings));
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
