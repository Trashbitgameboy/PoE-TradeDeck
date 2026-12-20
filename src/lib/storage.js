/*
 * PoE TradeDeck – shared storage layer.
 * Loaded as a classic script in content scripts, the popup and the service worker,
 * so it attaches to globalThis instead of using ES modules.
 */
(() => {
  const DEFAULTS = {
    searches: [], // { id, name, folder, url, game: "poe1"|"poe2", createdAt }
    folders: [], // { name, asc: { game, id } | null } – folder icons; folders also exist implicitly via searches
    liveHits: [], // { id, item, price, seller, game, url, tabId, time }
    settings: {
      liveNotifications: true,
      liveSound: true,
      liveSoundId: "beep",
      secretSounds: false,
      soundVolume: 0.5,
      trackerExpireSec: 0, // 0 = never auto-remove Tracker hits; else seconds
      highlightMods: true,
      ninjaPrices: true, // compare listings with poe.ninja and mark the cheapest
      resultSort: "default", // "default" | "deal" (best poe.ninja %) | "price" (lowest converted price)
      forceInstantBuyout: false, // force status dropdown to "Instant Buyout" & hide In-Person listings
      fuzzySearch: true, // put "~" in front of trade-site search inputs (full-text search)
      skin: "classic",
      panelPosition: "right", // "right" | "left" | "bottom" | "window"
      updateCheck: true, // look for new GitHub releases (see lib/update.js)
      autoInstall: false // install them via the update helper (tools/updater) without a click
    }
  };

  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  async function get(key) {
    const res = await chrome.storage.local.get(key);
    if (res[key] === undefined) return structuredClone(DEFAULTS[key]);
    if (key === "settings") {
      const merged = { ...DEFAULTS.settings, ...res[key] };
      if (res[key].trackerExpireSec === undefined && Number(res[key].trackerExpireMin) > 0) {
        merged.trackerExpireSec = Math.round(Number(res[key].trackerExpireMin) * 60);
      }
      return merged;
    }
    return res[key];
  }

  const set = (key, value) => chrome.storage.local.set({ [key]: value });

  async function update(key, fn) {
    const next = fn(await get(key));
    await set(key, next);
    return next;
  }

  // Rough chaos-equivalent value of a Live-Tracker hit (for "cheapest offer" pinning).
  function hitPriceValue(hit) {
    if (typeof hit?.priceVal === "number" && Number.isFinite(hit.priceVal) && hit.priceVal > 0) {
      return hit.priceVal;
    }
    const raw = (hit?.price || "").replace(/\s*\b(?:fee|gebühr|item is|in demand)\b.*$/i, "").trim();
    const m = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:×|x)?\s*([a-z][a-z\s'-]*)/i);
    if (!m) return null;
    const amount = parseFloat(m[1].replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const cur = m[2].toLowerCase().trim();
    if (/mirror/.test(cur)) return amount * 50000;
    if (/divine|\bdiv\b/.test(cur)) return amount * 200;
    if (/chaos|\bc\b/.test(cur)) return amount * 1;
    if (/exalt|\bex\b/.test(cur)) return amount * (hit?.game === "poe2" ? 0.08 : 12);
    if (/alch|regal|vaal|chance|aug/.test(cur)) return amount * 0.05;
    return amount;
  }

  // The strictly cheapest hit (oldest wins on ties). It stays pinned – and is never
  // auto-expired or trimmed – until a cheaper offer replaces it.
  function cheapestLiveHit(list) {
    let cheapest = null;
    let cheapestVal = Infinity;
    for (const h of [...(list || [])].reverse()) {
      const v = hitPriceValue(h);
      if (v !== null && v < cheapestVal) {
        cheapestVal = v;
        cheapest = h;
      }
    }
    return cheapest;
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
    renameSearch: (id, name) =>
      update("searches", (list) => list.map((s) => (s.id === id ? { ...s, name: name.trim() || s.name } : s))),
    moveSearch: (dragId, targetId, targetFolder) =>
      update("searches", (list) => {
        const idx = list.findIndex((s) => s.id === dragId);
        if (idx < 0) return list;
        const copy = list.slice();
        const [moved] = copy.splice(idx, 1);
        const updated = targetFolder !== undefined ? { ...moved, folder: targetFolder } : moved;
        if (!targetId) {
          copy.push(updated);
          return copy;
        }
        const tIdx = copy.findIndex((s) => s.id === targetId);
        if (tIdx < 0) copy.push(updated);
        else copy.splice(tIdx, 0, updated);
        return copy;
      }),

    // Folders (name + optional ascendancy icon; array order = display order)
    setFolder: (name, asc) =>
      update("folders", (list) => {
        const idx = list.findIndex((f) => f.name === name);
        if (idx >= 0) return list.map((f, i) => (i === idx ? { ...f, asc: asc || null } : f));
        return [...list, { name, asc: asc || null }];
      }),
    removeFolder: (name) => update("folders", (list) => list.filter((f) => f.name !== name)),
    async renameFolder(from, to) {
      await update("searches", (list) => list.map((s) => (s.folder === from ? { ...s, folder: to } : s)));
      await update("folders", (list) => list.filter((f) => f.name !== from));
    },
    reorderFolders: (dragName, targetName, allNames) =>
      update("folders", (list) => {
        const map = new Map(list.map((f) => [f.name, f]));
        const ordered = allNames.filter(Boolean).map((n) => map.get(n) || { name: n, asc: null });
        const fromIdx = ordered.findIndex((f) => f.name === dragName);
        const toIdx = ordered.findIndex((f) => f.name === targetName);
        if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return ordered;
        const [moved] = ordered.splice(fromIdx, 1);
        ordered.splice(toIdx, 0, moved);
        return ordered;
      }),

    // Live-Tracker hit log (keeps newest 50 hits)
    hitPriceValue,
    cheapestLiveHit,
    addLiveHit: (hit) =>
      update("liveHits", (list) => {
        const all = [{ id: uid(), time: Date.now(), ...hit }, ...(list || [])];
        const pinned = cheapestLiveHit(all);
        const kept = all.slice(0, 50);
        if (pinned && !kept.some((h) => h.id === pinned.id)) kept.splice(49, 1, pinned);
        return kept;
      }),
    pruneLiveHits: (maxAgeSec) => {
      if (!(maxAgeSec > 0)) return Promise.resolve();
      const cutoff = Date.now() - maxAgeSec * 1000;
      return update("liveHits", (list) => {
        const pinned = cheapestLiveHit(list);
        return (list || []).filter((h) => (h.time || 0) >= cutoff || h.id === pinned?.id);
      });
    },
    clearLiveHits: () => set("liveHits", []),

    // Full reset: clear all local data, settings and caches back to defaults.
    async resetAll() {
      await chrome.storage.local.clear();
      await chrome.storage.local.set(structuredClone(DEFAULTS));
    },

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
