/*
 * PoE TradeDeck – shared storage layer.
 * Loaded as a classic script in content scripts, the popup and the service worker,
 * so it attaches to globalThis instead of using ES modules.
 */
(() => {
  const DEFAULTS = {
    searches: [], // { id, name, folder, url, game: "poe1"|"poe2", createdAt }
    whispers: [], // { id, text, seller, item, price, game, url, createdAt }
    blacklist: [], // { account, note, createdAt }
    settings: {
      liveNotifications: true,
      liveSound: true,
      soundVolume: 0.5,
      blacklistMode: "hide", // "hide" | "dim"
      maxWhispers: 200,
      highlightMods: true,
      highlightTerms: [], // extra words to always highlight, e.g. "maximum Life"
      ninjaPrices: true, // compare listings with poe.ninja and mark the cheapest
      fuzzySearch: true, // put "~" in front of trade-site search inputs (full-text search)
      skin: "classic"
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

    // Whisper history
    async addWhisper(w) {
      const { maxWhispers } = await get("settings");
      return update("whispers", (list) => {
        // Ignore exact duplicates within 5 seconds (site sometimes copies twice).
        if (list[0] && list[0].text === w.text && Date.now() - list[0].createdAt < 5000) return list;
        return [{ id: uid(), createdAt: Date.now(), ...w }, ...list].slice(0, maxWhispers);
      });
    },
    removeWhisper: (id) => update("whispers", (list) => list.filter((w) => w.id !== id)),
    clearWhispers: () => set("whispers", []),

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
