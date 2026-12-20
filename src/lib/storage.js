/*
 * PoE TradeDeck – shared storage layer.
 * Loaded as a classic script in content scripts, the popup and the service worker,
 * so it attaches to globalThis instead of using ES modules.
 */
(() => {
  const DEFAULTS = {
    searches: [], // { id, name, folder, url, game: "poe1"|"poe2", createdAt }
    folders: [], // { name, asc: { game, id } | null } – folder icons; folders also exist implicitly via searches
    blacklist: [], // { account, note, createdAt }
    settings: {
      liveNotifications: true,
      liveSound: true,
      soundVolume: 0.5,
      blacklistMode: "hide", // "hide" | "dim"
      highlightMods: true,
      highlightTerms: [], // extra words to always highlight, e.g. "maximum Life"
      ninjaPrices: true, // compare listings with poe.ninja and mark the cheapest
      fuzzySearch: true, // put "~" in front of trade-site search inputs (full-text search)
      skin: "classic",
      updateCheck: true, // look for new GitHub releases (see lib/update.js)
      autoInstall: false // install them via the update helper (tools/updater) without a click
    }
  };

  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  async function get(key) {
    const res = await chrome.storage.local.get(key);
    if (res[key] === undefined) return structuredClone(DEFAULTS[key]);
    if (key === "settings") return { ...DEFAULTS.settings, ...res[key] };
    return res[key];
  }

  const set = (key, value) => chrome.storage.local.set({ [key]: value });

  async function update(key, fn) {
    const next = fn(await get(key));
    await set(key, next);
    return next;
  }

  const TDStore = {
    DEFAULTS,
    uid,
    get,
    set,
    update,

    // Saved searches
    addSearch: (s) => update("searches", (list) => [{ id: uid(), createdAt: Date.now(), folder: "", ...s }, ...list]),
    removeSearch: (id) => update("searches", (list) => list.filter((s) => s.id !== id)),

    // Folders (name + optional ascendancy icon)
    setFolder: (name, asc) =>
      update("folders", (list) => [...list.filter((f) => f.name !== name), { name, asc: asc || null }]),
    removeFolder: (name) => update("folders", (list) => list.filter((f) => f.name !== name)),
    async renameFolder(from, to) {
      await update("searches", (list) => list.map((s) => (s.folder === from ? { ...s, folder: to } : s)));
      await update("folders", (list) => list.filter((f) => f.name !== from));
    },

    // Seller blacklist (account names compared case-insensitively)
    normalize: (name) => (name || "").trim().toLowerCase(),
    addToBlacklist: (account, note = "") =>
      update("blacklist", (list) =>
        list.some((b) => TDStore.normalize(b.account) === TDStore.normalize(account))
          ? list
          : [{ account: account.trim(), note, createdAt: Date.now() }, ...list]
      ),
    removeFromBlacklist: (account) =>
      update("blacklist", (list) => list.filter((b) => TDStore.normalize(b.account) !== TDStore.normalize(account))),

    // Backup
    async exportAll() {
      // Only user data – cached poe.ninja snapshots are left out.
      const data = await chrome.storage.local.get(Object.keys(DEFAULTS));
      return { app: "poe-tradedeck", version: 1, exportedAt: new Date().toISOString(), data };
    },
    async importAll(json) {
      if (!json || json.app !== "poe-tradedeck" || typeof json.data !== "object") {
        throw new Error("Keine gültige TradeDeck-Sicherung.");
      }
      const allowed = Object.keys(DEFAULTS);
      const clean = Object.fromEntries(Object.entries(json.data).filter(([k]) => allowed.includes(k)));
      await chrome.storage.local.set(clean);
    }
  };

  globalThis.TDStore = TDStore;
})();
