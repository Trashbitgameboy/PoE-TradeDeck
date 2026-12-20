/* PoE TradeDeck – service worker: live-search notifications. */
importScripts("../lib/storage.js");

const GAME_LABEL = { poe1: "PoE 1", poe2: "PoE 2" };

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

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    await chrome.storage.local.set({ settings: TDStore.DEFAULTS.settings });
  }
});
