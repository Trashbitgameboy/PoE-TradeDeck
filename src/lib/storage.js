/*
 * PoE TradeDeck – shared storage layer.
 * Loaded as a classic script in content scripts, the popup and the service worker,
 * so it attaches to globalThis instead of using ES modules.
 */
(() => {
  const DEFAULTS = {
    searches: [], // { id, name, folder, url, game: "poe1"|"poe2", createdAt, upgrade? } – upgrade: see lib/upgrade.js
    pobLast: null, // last loaded PoB build { title, game, items, loadedAt } – compare item for upgrade searches
    folders: [], // { name, asc: { game, id } | null, build? } – build: linked build, see setFolderBuild
    activeBuild: null, // name of the folder whose build the trade page compares listings with
    liveHits: [], // { id, item, price, seller, game, url, tabId, time }
    priceHistory: {}, // search id -> [{ day: "YYYY-MM-DD", v, cur, label }] – cheapest price seen per day
    settings: {
      liveNotifications: true,
      liveSound: true,
      liveSoundId: "beep",
      secretSounds: false,
      soundVolume: 0.5,
      trackerExpireSec: 0, // 0 = never auto-remove Tracker hits; else seconds
      trackerPinMode: "price", // pinned Tracker hit: "price" (cheapest) | "stats" (best values) | "value" (values per price)
      autoConfirmDemand: false, // Tracker "Hideout": confirm the site's "item is in demand" question automatically
      liveUpgradeOnly: false, // Live alarms only for listings better than your item (active build / upgrade search)
      liveUpgradeMin: 5, // … by at least this many percent
      highlightMods: true,
      ninjaPrices: true, // compare listings with poe.ninja and mark the cheapest
      forceInstantBuyout: false, // force status dropdown to "Instant Buyout" & hide In-Person listings
      fuzzySearch: true, // put "~" in front of what is typed into "+ Add Stat Filter" (full-text search)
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

  // Searched stat values only compare within the same search (same filters).
  const hitSearchKey = (h) => h?.search || (h?.url || "").replace(/\/live\/?(?:[?#].*)?$/, "");

  const isNum = (v) => typeof v === "number" && Number.isFinite(v);

  // Stat score per hit in 0..1: each searched stat relative to the best value of that stat
  // among the hits of the same search, averaged over all stats searched there.
  // Hits of an upgrade search (weighted sum, `wscore`) are compared by that score instead.
  function liveStatScores(list) {
    const wmax = new Map();
    for (const h of list || []) {
      if (isNum(h?.wscore)) wmax.set(hitSearchKey(h), Math.max(wmax.get(hitSearchKey(h)) ?? -Infinity, h.wscore));
    }
    const groups = new Map();
    for (const h of list || []) {
      if (!h?.stats || typeof h.stats !== "object") continue;
      const key = hitSearchKey(h);
      const g = groups.get(key) || new Map();
      for (const [stat, v] of Object.entries(h.stats)) {
        if (typeof v === "number" && Number.isFinite(v)) g.set(stat, Math.max(g.get(stat) ?? -Infinity, v));
      }
      groups.set(key, g);
    }
    const scores = new Map();
    for (const h of list || []) {
      const max = wmax.get(hitSearchKey(h));
      if (max !== undefined) {
        if (isNum(h.wscore)) scores.set(h.id, max > 0 ? Math.max(0, h.wscore) / max : 0);
        continue;
      }
      const g = groups.get(hitSearchKey(h));
      if (!g || !g.size || !h.stats) continue;
      let sum = 0;
      for (const [stat, max] of g) {
        const v = h.stats[stat];
        if (typeof v === "number" && Number.isFinite(v) && max > 0) sum += Math.max(0, v) / max;
      }
      scores.set(h.id, sum / g.size);
    }
    return scores;
  }

  /**
   * The pinned Tracker hit for a mode (oldest wins on ties, so a pin only changes when beaten):
   *  - "price": cheapest offer
   *  - "stats": best searched stat values, cheaper offer on equal values
   *  - "value": best stat score per price (price/performance); for an upgrade search with a
   *    compare item (baselines: search key -> its score) the gain over that item per price
   * Without any captured stat values the stat modes fall back to the cheapest offer.
   */
  function pinnedLiveHit(list, mode = "price", baselines = null) {
    if (mode !== "stats" && mode !== "value") return cheapestLiveHit(list);
    const scores = liveStatScores(list);
    if (!scores.size) return cheapestLiveHit(list);
    const EPS = 1e-9;
    let best = null;
    let bestScore = -Infinity;
    let bestPrice = Infinity;
    for (const h of [...(list || [])].reverse()) {
      const score = scores.get(h.id);
      if (score === undefined) continue;
      const price = hitPriceValue(h) ?? Infinity;
      if (mode === "stats") {
        if (score > bestScore + EPS || (Math.abs(score - bestScore) <= EPS && price < bestPrice)) {
          best = h;
          bestScore = score;
          bestPrice = price;
        }
      } else {
        const base = isNum(h.wscore) ? baselines?.get(hitSearchKey(h)) : undefined;
        const gain = base > 0 ? (h.wscore - base) / base : score;
        if (!(gain > 0) || !Number.isFinite(price)) continue;
        const ratio = gain / price;
        if (ratio > bestScore + EPS) {
          best = h;
          bestScore = ratio;
        }
      }
    }
    return best || cheapestLiveHit(list);
  }

  const pinModeOf = async () => (await get("settings"))?.trackerPinMode || "price";

  /** Score of the compare item per upgrade search: Map(search URL -> score). */
  function upgradeBaselines(searches) {
    const map = new Map();
    for (const s of searches || []) {
      const v = s?.upgrade?.current?.score;
      if (s?.url && isNum(v) && v > 0) map.set(s.url, v);
    }
    return map;
  }

  const TDStore = {
    DEFAULTS,
    uid,
    get,
    set,
    update,

    // Saved searches
    addSearch: (s) => update("searches", (list) => [{ id: uid(), createdAt: Date.now(), folder: "", ...s }, ...list]),
    async removeSearch(id) {
      await update("searches", (list) => list.filter((s) => s.id !== id));
      await update("priceHistory", ({ [id]: _gone, ...rest }) => rest);
    },

    /** Keeps the cheapest price seen per day (30 days) for a saved search. */
    async addPrice(searchId, { v, cur, label }) {
      const all = await get("priceHistory");
      const list = [...(all[searchId] || [])];
      const now = new Date();
      const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const last = list[list.length - 1];
      if (last?.day === day) {
        if (last.cur === cur && last.v <= v) return;
        list.pop();
      }
      list.push({ day, v, cur, label });
      await set("priceHistory", { ...all, [searchId]: list.slice(-30) });
    },

    /** Shopping list entry of a folder's build: { budget, cur, done } per slot. */
    setShop: (name, slot, patch) =>
      update("folders", (list) =>
        list.map((f) => (f.name === name ? { ...f, shop: { ...f.shop, [slot]: { ...f.shop?.[slot], ...patch } } } : f))
      ),
    updateSearch: (id, patch) =>
      update("searches", (list) =>
        list.map((s) => (s.id === id ? { ...s, ...(typeof patch === "function" ? patch(s) : patch) } : s))
      ),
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
    async removeFolder(name) {
      await update("folders", (list) => list.filter((f) => f.name !== name));
      if ((await get("activeBuild")) === name) await set("activeBuild", null);
    },
    async renameFolder(from, to) {
      await update("searches", (list) => list.map((s) => (s.folder === from ? { ...s, folder: to } : s)));
      // Keep icon and linked build under the new name.
      await update("folders", (list) => list.map((f) => (f.name === from ? { ...f, name: to } : f)).filter((f, i, all) => all.findIndex((g) => g.name === f.name) === i));
      if ((await get("activeBuild")) === from) await set("activeBuild", to);
    },
    /**
     * Linked build of a folder: { source, game, title, level, stats, items, loadedAt } or null.
     * stats = PoB PlayerStats (Life, TotalEHP, FullDPS, …), items = equipped items (lib/pob.js).
     */
    setFolderBuild: (name, build) =>
      update("folders", (list) => {
        const idx = list.findIndex((f) => f.name === name);
        if (idx >= 0) return list.map((f, i) => (i === idx ? { ...f, build: build || null } : f));
        return [...list, { name, asc: null, build: build || null }];
      }),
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
    pinnedLiveHit,
    hitSearchKey,
    upgradeBaselines,
    async addLiveHit(hit) {
      const mode = await pinModeOf();
      const baselines = upgradeBaselines(await get("searches"));
      return update("liveHits", (list) => {
        const all = [{ id: uid(), time: Date.now(), ...hit }, ...(list || [])];
        const pinned = pinnedLiveHit(all, mode, baselines);
        const kept = all.slice(0, 50);
        if (pinned && !kept.some((h) => h.id === pinned.id)) kept.splice(49, 1, pinned);
        return kept;
      });
    },
    /** Attach stat values that were read after the hit was stored. Returns true if the hit was found. */
    async setLiveHitStats(rowId, search, stats, wscore = null) {
      if (!rowId || (!stats && !isNum(wscore))) return false;
      let found = false;
      await update("liveHits", (list) =>
        (list || []).map((h) => {
          if (h.rowId !== rowId || (search && h.search && h.search !== search)) return h;
          const next = { ...h };
          if (stats && !h.stats) next.stats = stats;
          if (isNum(wscore) && !isNum(h.wscore)) next.wscore = wscore;
          if (next.stats === h.stats && next.wscore === h.wscore) return h;
          found = true;
          return next;
        })
      );
      return found;
    },
    async pruneLiveHits(maxAgeSec, mode) {
      if (!(maxAgeSec > 0)) return;
      const pinMode = mode || (await pinModeOf());
      const baselines = upgradeBaselines(await get("searches"));
      const cutoff = Date.now() - maxAgeSec * 1000;
      return update("liveHits", (list) => {
        const pinned = pinnedLiveHit(list, pinMode, baselines);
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
