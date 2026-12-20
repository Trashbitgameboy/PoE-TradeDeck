/* PoE TradeDeck – service worker: live-search notifications. */
importScripts("../lib/storage.js", "ninja.js");

const GAME_LABEL = { poe1: "PoE 1", poe2: "PoE 2" };

// poe.ninja snapshots for the content script (cached, see ninja.js).
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "ninja-snapshot") return;
  getNinjaSnapshot(msg.game, msg.league)
    .then((snapshot) => sendResponse({ ok: true, snapshot }))
    .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
  return true; // async response
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== "live-hit") return;
  const tabId = sender.tab?.id;
  chrome.notifications.create(`td-live-${tabId ?? "x"}-${Date.now()}`, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon128.png"),
    title: `Live-Treffer · ${GAME_LABEL[msg.game] || "PoE"}`,
    message: [msg.item, msg.price].filter(Boolean).join(" — "),
    contextMessage: msg.seller ? `Seller: ${msg.seller}` : undefined,
    priority: 2
  });
});

// Clicking a notification focuses the trade tab that produced it.
chrome.notifications.onClicked.addListener(async (id) => {
  const tabId = Number(id.split("-")[2]);
  if (!Number.isInteger(tabId)) return;
  try {
    const tab = await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } catch {
    /* tab was closed */
  }
  chrome.notifications.clear(id);
});

// ---------- side panel ----------
// TradeDeck lives in the browser's side panel: a click on the icon opens it.
// Browsers without the side panel API fall back to the same page as a popup.
async function setupSidePanel() {
  if (chrome.sidePanel?.setPanelBehavior) {
    await chrome.action.setPopup({ popup: "" });
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } else {
    await chrome.action.setPopup({ popup: "popup/popup.html?view=popup" });
  }
}

chrome.runtime.onStartup.addListener(setupSidePanel);
chrome.runtime.onInstalled.addListener(setupSidePanel);
setupSidePanel();

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    await chrome.storage.local.set({ settings: TDStore.DEFAULTS.settings });
  }
});
