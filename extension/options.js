import { ENGINES, normalizeSettings } from "./engines.js";

const $ = (id) => document.getElementById(id);
const enginesBox = $("engines");

function renderEngines(defaultEngines) {
  enginesBox.innerHTML = "";
  for (const engine of ENGINES) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = engine.id;
    box.checked = defaultEngines.includes(engine.id);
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

async function init() {
  const settings = normalizeSettings(await chrome.storage.local.get(null));
  $("apiKey").value = settings.saucenaoApiKey;
  $("openInBackground").checked = settings.openInBackground;
  renderEngines(settings.defaultEngines);
}

$("save").addEventListener("click", async () => {
  const defaultEngines = [...enginesBox.querySelectorAll("input:checked")].map((b) => b.value);
  if (!defaultEngines.length) {
    $("msg").textContent = "Pilih minimal satu engine default.";
    $("msg").className = "msg error";
    return;
  }
  await chrome.storage.local.set({
    saucenaoApiKey: $("apiKey").value.trim(),
    defaultEngines,
    openInBackground: $("openInBackground").checked,
  });
  $("msg").textContent = "Pengaturan tersimpan.";
  $("msg").className = "msg";
});

init();
