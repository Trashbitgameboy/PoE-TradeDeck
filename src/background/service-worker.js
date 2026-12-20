/* PoE TradeDeck – service worker (Chrome) / background event page (Firefox). */
if (typeof importScripts === "function") importScripts("../lib/storage.js", "../lib/update.js", "../lib/upgrade.js", "ninja.js");

const GAME_LABEL = { poe1: "PoE 1", poe2: "PoE 2" };

// Searched stat values of a Live hit: keep only short string keys with finite numbers.
function cleanStats(stats) {
  if (!stats || typeof stats !== "object") return null;
  const out = {};
  for (const [k, v] of Object.entries(stats).slice(0, 20)) {
    if (typeof k === "string" && k.length <= 200 && typeof v === "number" && Number.isFinite(v)) out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

const finiteOrNull = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

// Texts of trade stat ids for upgrade searches (the content script cannot fetch the
// stat list cross-origin on pathofexile2.com). Cached for a day, see lib/upgrade.js.
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "trade-stat-texts") return;
  const game = msg.game === "poe2" ? "poe2" : "poe1";
  const ids = Array.isArray(msg.ids) ? msg.ids.filter((id) => typeof id === "string").slice(0, 200) : [];
  TDUpgrade.tradeStats(game)
    .then((data) => sendResponse({ ok: true, texts: TDUpgrade.statTexts(data, ids) }))
    .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
  return true;
});

// poe.ninja snapshots for the content script (cached, see ninja.js).
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "ninja-snapshot") return;
  getNinjaSnapshot(msg.game, msg.league)
    .then((snapshot) => sendResponse({ ok: true, snapshot }))
    .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
  return true; // async response
});

let detachedWinId = null;
let cachedPanelPosition = "right";
let offscreenCreating = null;
const openPanels = new Set();

async function ensureOffscreenAudio() {
  if (!chrome.offscreen?.createDocument) return false;
  try {
    if (chrome.offscreen.hasDocument && (await chrome.offscreen.hasDocument())) return true;
    if (offscreenCreating) {
      await offscreenCreating;
      return true;
    }
    offscreenCreating = chrome.offscreen
      .createDocument({
        url: "background/offscreen.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Play PoE TradeDeck Live Tracker alert sounds in the background"
      })
      .finally(() => {
        offscreenCreating = null;
      });
    await offscreenCreating;
    return true;
  } catch {
    return false;
  }
}

async function playTrackerSound() {
  const s = await TDStore.get("settings");
  if (!s.liveSound) return false;
  if (await ensureOffscreenAudio()) {
    try {
      const res = await chrome.runtime.sendMessage({
        target: "offscreen",
        type: "play-sound",
        soundId: s.liveSoundId,
        volume: s.soundVolume,
        includeSecret: Boolean(s.secretSounds)
      });
      if (res?.ok) return true;
    } catch {
      /* fall through to open panel */
    }
  }
  for (const p of [...openPanels]) {
    try {
      p.port.postMessage({ type: "play-live-sound" });
      return true;
    } catch {
      openPanels.delete(p);
    }
  }
  return false;
}

chrome.runtime.onConnect?.addListener((port) => {
  if (port.name !== "td-panel") return;
  const entry = { port, view: "panel", tabId: null, windowId: null, visible: true };
  openPanels.add(entry);
  port.onMessage.addListener((msg) => {
    if (msg?.type !== "panel-state") return;
    if (msg.view) entry.view = msg.view;
    if (msg.tabId !== undefined) entry.tabId = msg.tabId;
    if (msg.windowId !== undefined) entry.windowId = msg.windowId;
    if (typeof msg.visible === "boolean") entry.visible = msg.visible;
  });
  port.onDisconnect.addListener(() => {
    openPanels.delete(entry);
  });
});

chrome.windows?.onRemoved?.addListener((winId) => {
  if (winId === detachedWinId) detachedWinId = null;
});

async function closeDetachedWindow() {
  let closed = false;
  for (const p of [...openPanels]) {
    if (p.view === "window") {
      try {
        p.port.postMessage({ type: "close-panel" });
        closed = true;
      } catch {
        openPanels.delete(p);
      }
    }
  }
  if (detachedWinId !== null) {
    const id = detachedWinId;
    detachedWinId = null;
    try {
      await chrome.windows.remove(id);
      closed = true;
    } catch {
      /* already closed */
    }
  }
  return closed;
}

function findOpenSidePanel(tabId, windowId) {
  return [...openPanels].find(
    (p) =>
      p.view === "panel" &&
      p.visible !== false &&
      (p.tabId === tabId ||
        (p.tabId === null && p.windowId === windowId) ||
        (p.tabId === null && p.windowId === null))
  );
}

TDStore.get("settings")
  .then((s) => {
    cachedPanelPosition = s?.panelPosition || "right";
  })
  .catch(() => {});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings?.newValue) {
    cachedPanelPosition = changes.settings.newValue.panelPosition || "right";
  }
});

async function openDetachedWindow() {
  if (detachedWinId !== null) {
    try {
      await chrome.windows.update(detachedWinId, { focused: true });
      return;
    } catch {
      detachedWinId = null;
    }
  }
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL("popup/popup.html?view=window"),
    type: "popup",
    width: 410,
    height: 740
  });
  detachedWinId = win?.id ?? null;
}

// ---------- background live searches (searchId -> tabId, max 50 parallel) ----------
const MAX_LIVE = 50;

async function getActiveLive() {
  const { activeLive } = await chrome.storage.local.get("activeLive");
  return activeLive && typeof activeLive === "object" ? { ...activeLive } : {};
}

async function toggleBackgroundLive(searchId, url) {
  const map = await getActiveLive();
  const existingTabId = map[searchId];
  if (Number.isInteger(existingTabId)) {
    delete map[searchId];
    await chrome.storage.local.set({ activeLive: map });
    try {
      await chrome.tabs.remove(existingTabId);
    } catch {
      /* tab already closed */
    }
    return { active: false };
  }
  if (Object.keys(map).length >= MAX_LIVE) {
    return {
      limit: true,
      error: `Maximal ${MAX_LIVE} Live-Suchen gleichzeitig möglich. Bitte zuerst eine aktive Live-Suche beenden.`
    };
  }
  const liveUrl = url.endsWith("/live") ? url : `${url}/live`;
  const tab = await chrome.tabs.create({ url: liveUrl, active: false });
  if (tab?.id !== undefined) {
    map[searchId] = tab.id;
    await chrome.storage.local.set({ activeLive: map });
  }
  return { active: true, tabId: tab?.id };
}

chrome.tabs.onRemoved.addListener(async (closedId) => {
  const map = await getActiveLive();
  let changed = false;
  for (const [sid, tid] of Object.entries(map)) {
    if (tid === closedId) {
      delete map[sid];
      changed = true;
    }
  }
  if (changed) await chrome.storage.local.set({ activeLive: map });
});

async function stopAllBackgroundLive() {
  const map = await getActiveLive();
  const ids = Object.values(map).filter((id) => Number.isInteger(id));
  await chrome.storage.local.set({ activeLive: {} });
  if (ids.length) {
    try {
      await chrome.tabs.remove(ids);
    } catch {
      /* some tabs may already be closed */
    }
  }
  return { stopped: ids.length };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "stop-all-live") {
    stopAllBackgroundLive()
      .then((res) => sendResponse({ ok: true, ...res }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }
  if (msg?.type === "toggle-live" && msg.searchId && msg.url) {
    toggleBackgroundLive(msg.searchId, msg.url)
      .then((res) => sendResponse({ ok: true, ...res }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }
  if (msg?.type === "relay-live-sound") {
    playTrackerSound().catch(() => {});
    return;
  }
  if (msg?.type === "detach-panel") {
    openDetachedWindow().catch(() => {});
    return;
  }
  if (msg?.type === "open-side-panel") {
    const pos = msg.panelPosition || cachedPanelPosition;
    const tabId = sender.tab?.id;
    const windowId = sender.tab?.windowId ?? null;

    // Toggle off: if TradeDeck is already open on this tab (or as detached window), collapse it.
    if (!msg.forceOpen) {
      const openPanel = findOpenSidePanel(tabId, windowId);
      if (openPanel) {
        try {
          openPanel.port.postMessage({ type: "close-panel" });
        } catch {
          openPanels.delete(openPanel);
        }
        if (globalThis.browser?.sidebarAction?.close) {
          globalThis.browser.sidebarAction.close().catch?.(() => {});
        }
        sendResponse({ ok: true, action: "closed", mode: "sidePanel" });
        return true;
      }
      const hasOpenWindow = detachedWinId !== null || [...openPanels].some((p) => p.view === "window");
      if (hasOpenWindow) {
        closeDetachedWindow()
          .then(() => sendResponse({ ok: true, action: "closed", mode: "window" }))
          .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
        return true;
      }
    }

    if (pos === "window") {
      openDetachedWindow()
        .then(() => sendResponse({ ok: true, action: "opened", mode: "window" }))
        .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
      return true;
    }
    if (tabId !== undefined && chrome.sidePanel?.open) {
      // Must be called synchronously inside onMessage (no await before open) so the click's user gesture stays valid.
      chrome.sidePanel.setOptions?.({ tabId, path: "popup/popup.html", enabled: true })?.catch?.(() => {});
      chrome.sidePanel
        .open({ tabId })
        .then(() => sendResponse({ ok: true, action: "opened", mode: "sidePanel" }))
        .catch((err) => {
          console.warn("TradeDeck: sidePanel.open fehlgeschlagen, Fallback auf Fenster:", err);
          return openDetachedWindow()
            .then(() => sendResponse({ ok: true, action: "opened", mode: "window-fallback" }))
            .catch((e2) => sendResponse({ ok: false, error: String(e2?.message || e2) }));
        });
      return true;
    }
    if (globalThis.browser?.sidebarAction?.open) {
      globalThis.browser.sidebarAction
        .open()
        .then(() => sendResponse({ ok: true, action: "opened", mode: "sidebar" }))
        .catch((err) => {
          console.warn("TradeDeck: sidebarAction.open fehlgeschlagen, Fallback auf Fenster:", err);
          return openDetachedWindow()
            .then(() => sendResponse({ ok: true, action: "opened", mode: "window-fallback" }))
            .catch((e2) => sendResponse({ ok: false, error: String(e2?.message || e2) }));
        });
      return true;
    }
    openDetachedWindow()
      .then(() => sendResponse({ ok: true, action: "opened", mode: "window" }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  if (msg?.type === "live-hit-stats") {
    // Late stat values of a hit; the hit itself may still be on its way into storage.
    const stats = cleanStats(msg.stats);
    const search = typeof msg.search === "string" ? msg.search : "";
    const rowId = typeof msg.rowId === "string" ? msg.rowId : "";
    const wscore = finiteOrNull(msg.wscore);
    TDStore.setLiveHitStats(rowId, search, stats, wscore)
      .then((found) =>
        found ? true : new Promise((r) => setTimeout(r, 600)).then(() => TDStore.setLiveHitStats(rowId, search, stats, wscore))
      )
      .catch(() => {});
    return;
  }
  if (msg?.type !== "live-hit") return;
  const tabId = sender.tab?.id;
  TDStore.addLiveHit({
    game: msg.game,
    rowId: msg.rowId || "",
    item: msg.item || "Neues Angebot",
    price: msg.price || "",
    priceVal: typeof msg.priceVal === "number" && Number.isFinite(msg.priceVal) ? msg.priceVal : null,
    seller: msg.seller || "",
    url: msg.url || "",
    search: typeof msg.search === "string" ? msg.search : "",
    stats: cleanStats(msg.stats),
    wscore: finiteOrNull(msg.wscore),
    ninja: msg.ninja || null,
    tabId
  }).catch(() => {});
  if (msg.notify !== false) {
    chrome.notifications.create(`td-live-${tabId ?? "x"}-${Date.now()}`, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: `Live-Treffer · ${GAME_LABEL[msg.game] || "PoE"}`,
      message: [msg.item, msg.price].filter(Boolean).join(" — "),
      contextMessage: msg.seller ? `Seller: ${msg.seller}` : undefined,
      priority: 2
    });
  }
  if (msg.sound !== false) {
    playTrackerSound()
      .then((played) => sendResponse({ ok: true, soundPlayed: played }))
      .catch(() => sendResponse({ ok: true, soundPlayed: false }));
    return true;
  }
  sendResponse({ ok: true, soundPlayed: false });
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

// ---------- overlay toggle on trade tabs; compact popup elsewhere ----------
async function setupSidePanel() {
  if (chrome.sidePanel?.setPanelBehavior) {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
  }
  await chrome.action.setPopup({ popup: "popup/popup.html?view=popup" });
}

chrome.runtime.onStartup.addListener(setupSidePanel);
chrome.runtime.onInstalled.addListener(setupSidePanel);
setupSidePanel();

// On trade tabs, clicking the toolbar icon toggles the non-shifting in-page overlay
// (or the detached window if selected). On other sites it opens the compact popup.
const TRADE_URL = /^https:\/\/([a-z0-9-]+\.)?pathofexile2?\.com\/trade/i;

async function panelForTab(tab) {
  if (tab?.id === undefined) return;
  const isTrade = TRADE_URL.test(tab.url || "");
  try {
    if (chrome.sidePanel?.setOptions) {
      await chrome.sidePanel.setOptions({ tabId: tab.id, enabled: false });
    }
    await chrome.action.setPopup({ tabId: tab.id, popup: isTrade ? "" : "popup/popup.html?view=popup" });
  } catch {
    /* tab closed meanwhile */
  }
}

chrome.action?.onClicked?.addListener(async (tab) => {
  if (cachedPanelPosition === "window") {
    const hasOpenWindow = detachedWinId !== null || [...openPanels].some((p) => p.view === "window");
    if (hasOpenWindow) await closeDetachedWindow();
    else await openDetachedWindow();
    return;
  }
  if (tab?.id !== undefined) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: "dock-toggle" });
      return;
    } catch {
      /* content script not ready yet – fall back to detached window */
    }
  }
  await openDetachedWindow();
});

chrome.tabs.onUpdated.addListener((_id, info, tab) => {
  if (info.url || info.status === "loading") panelForTab(tab);
});
chrome.tabs.onCreated.addListener(panelForTab);
const panelForAllTabs = async () => (await chrome.tabs.query({})).forEach(panelForTab);
chrome.runtime.onStartup.addListener(panelForAllTabs);
chrome.runtime.onInstalled.addListener(panelForAllTabs);

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    await chrome.storage.local.set({ settings: TDStore.DEFAULTS.settings });
  } else if (reason === "update") {
    // Reload open trade tabs so they immediately pick up the new content script.
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab?.id !== undefined && TRADE_URL.test(tab.url || "")) {
        chrome.tabs.reload(tab.id).catch(() => {});
      }
    }
  }
});

// ---------- updates ----------
// Checks GitHub for a newer release (at most every 6 hours) and marks the
// toolbar icon. Installing stays manual: see the notice in the side panel.
async function showUpdateBadge() {
  const { available } = await TDUpdate.state();
  const { updateCheck } = await TDStore.get("settings");
  await chrome.action.setBadgeText({ text: available && updateCheck ? "↑" : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#af6025" });
  await chrome.action.setTitle({ title: available && updateCheck ? "PoE TradeDeck – Update verfügbar" : "PoE TradeDeck öffnen" });
}

async function checkForUpdate(force = false) {
  const { updateCheck, autoInstall } = await TDStore.get("settings");
  if (updateCheck) await TDUpdate.check({ force });
  await showUpdateBadge();
  if (updateCheck && autoInstall) await autoInstallUpdate();
}

// With the update helper (tools/updater) and "Updates automatisch installieren":
// install a new release right away, then reload the extension.
async function autoInstallUpdate() {
  const { available, latest } = await TDUpdate.state();
  if (!available) return;
  try {
    const res = await chrome.runtime.sendNativeMessage("de.tradedeck.updater", {
      cmd: "update",
      version: latest.version,
      zipUrl: latest.zipUrl
    });
    if (!res?.ok) throw new Error(res?.error || "unbekannter Fehler");
    chrome.runtime.reload();
  } catch (err) {
    // Helper missing or update failed: the notice in the side panel stays.
    console.warn("TradeDeck: automatisches Update fehlgeschlagen:", err);
  }
}

chrome.alarms.create("td-update", { periodInMinutes: 360 });
chrome.alarms.onAlarm.addListener((a) => a.name === "td-update" && checkForUpdate());
chrome.runtime.onStartup.addListener(() => checkForUpdate());
chrome.runtime.onInstalled.addListener(() => checkForUpdate(true)); // also right after an update
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.update || changes.settings)) showUpdateBadge();
});
