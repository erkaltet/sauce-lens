import { ENGINES, buildSearchUrl, isPublicHttpUrl, normalizeSettings } from "./engines.js";

const MENU_PARENT = "saucelens-parent";
const MENU_ALL = "saucelens-all";

async function getSettings() {
  const raw = await chrome.storage.local.get(null);
  return normalizeSettings(raw);
}

function buildMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_PARENT,
      title: "Cari sauce",
      contexts: ["image"],
    });
    for (const engine of ENGINES) {
      chrome.contextMenus.create({
        id: `saucelens-${engine.id}`,
        parentId: MENU_PARENT,
        title: engine.name,
        contexts: ["image"],
      });
    }
    chrome.contextMenus.create({
      id: "saucelens-sep",
      parentId: MENU_PARENT,
      type: "separator",
      contexts: ["image"],
    });
    chrome.contextMenus.create({
      id: MENU_ALL,
      parentId: MENU_PARENT,
      title: "Cari di semua (engine default)",
      contexts: ["image"],
    });
  });
}

chrome.runtime.onInstalled.addListener(buildMenus);
chrome.runtime.onStartup.addListener(buildMenus);

async function openSearchTabs(engineIds, imageUrl) {
  const settings = await getSettings();
  let first = true;
  for (const id of engineIds) {
    const url = buildSearchUrl(id, imageUrl);
    await chrome.tabs.create({
      url,
      active: !settings.openInBackground && first,
    });
    first = false;
  }
}

chrome.contextMenus.onClicked.addListener(async (info) => {
  const imageUrl = info.srcUrl || "";
  if (!isPublicHttpUrl(imageUrl)) {
    // Gambar blob:/data: atau lokal tidak punya URL publik.
    // Arahkan ke popup (sebagai tab) supaya user bisa upload file-nya.
    await chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?perlu-file=1") });
    return;
  }
  try {
    if (info.menuItemId === MENU_ALL) {
      const settings = await getSettings();
      await openSearchTabs(settings.defaultEngines, imageUrl);
    } else if (String(info.menuItemId).startsWith("saucelens-")) {
      const engineId = String(info.menuItemId).slice("saucelens-".length);
      await openSearchTabs([engineId], imageUrl);
    }
  } catch (err) {
    console.error("SauceLens:", err);
  }
});
