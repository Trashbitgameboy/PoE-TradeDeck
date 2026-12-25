/*
 * PoE TradeDeck – content script for pathofexile.com/trade and /trade2.
 * Features: live-search alerts, mod highlighting, poe.ninja prices,
 * fuzzy search and saved searches via the side panel.
 */
(() => {
  const {
    SELECTORS,
    parseUrl,
    getSeller,
    getItem,
    getPrice,
    normalizeStat,
    matchesStat,
    modLineValue,
    getSearchedStats,
    getModLines,
    getModText,
    getDefences,
    addStatFilter,
    removeStatFilter,
    getSearchName,
    getSearchPriceFilter,
    isNonInstantRow,
    enforceInstantBuyoutDropdown
  } = globalThis.TDSite;
  const Store = globalThis.TDStore;
  const Pricing = globalThis.TDPricing;
  const Sounds = globalThis.TDSounds;
  const Up = globalThis.TDUpgrade;
  const Build = globalThis.TDBuild;

  const state = {
    settings: Store.DEFAULTS.settings,
    seenRows: new Set(),
    ninja: null, // poe.ninja snapshot for the current game + league
    ninjaKey: "",
    ninjaError: "",
    liveArmedFor: null, // canonical URL of the live search whose first batch is done
    urlStats: { key: null, ids: [] }, // stat filter ids packed into the search URL
    build: null, // { name, data } – build of the active folder (see lib/build.js)
    savedId: null, // saved search that this page shows (for its price history)
    // Upgrade search (weighted sum): weights of the current search, stat texts for them,
    // and the score of the compare item chosen in the side panel.
    upgrade: { key: null, body: null, weights: [], min: null, texts: {}, labels: {}, base: null, baseLabel: "" },
    upgradeReady: null,
    initialQueryId: parseUrl(location.href)?.queryId || null // the search the page's embedded state belongs to
  };

  // ---------- helpers ----------
  const info = () => parseUrl(location.href);

  const normalizeDock = (pos) => (pos === "left" || pos === "window" ? pos : "right");

  async function loadActiveBuild() {
    const [name, folders] = await Promise.all([Store.get("activeBuild"), Store.get("folders")]);
    const data = name ? folders.find((f) => f.name === name)?.build : null;
    const page = info();
    state.buildGame = page?.game || null;
    // Only a build of the same game as this trade page.
    state.build = data && (!page || data.game === page.game) ? { name, data } : null;
  }

  async function loadSavedId() {
    const url = info()?.canonical;
    state.savedId = (await Store.get("searches")).find((s) => s.url === url)?.id || null;
  }

  async function loadState() {
    await loadActiveBuild();
    await loadSavedId();
    state.settings = await Store.get("settings");
    state.settings.panelPosition = normalizeDock(state.settings.panelPosition);
    document.documentElement.dataset.tdSkin = state.settings.skin || "classic";
    document.documentElement.dataset.tdDock = state.settings.panelPosition;
  }

  const playAlertSound = () => {
    const p = Sounds?.play(
      state.settings.liveSoundId,
      state.settings.soundVolume,
      Boolean(state.settings.secretSounds)
    );
    Promise.resolve(p)
      .then((res) => {
        if (res && res.ok === false) {
          chrome.runtime.sendMessage({ type: "relay-live-sound" })?.catch?.(() => {});
        }
      })
      .catch(() => {});
  };

  // ---------- result rows ----------
  /**
   * Active stat filters of the current search. While the filter pane is in the DOM it is the
   * source of truth (and is remembered per search); once the filters are hidden
   * ("Hide Filters") the last known filters of that search are used.
   */
  const SEARCHED_KEY = "td-searched-stats";
  // Read at most every 250 ms: new Live rows and the highlight pass all ask for it.
  let searchedMemo = { at: 0, url: "", value: [] };
  function currentSearchedStats() {
    const url = location.href;
    if (searchedMemo.url === url && performance.now() - searchedMemo.at < 250) return searchedMemo.value;
    const value = readSearchedStats();
    searchedMemo = { at: performance.now(), url, value };
    return value;
  }

  function readSearchedStats() {
    const key = info()?.canonical || location.pathname;
    let cache = {};
    try {
      cache = JSON.parse(sessionStorage.getItem(SEARCHED_KEY) || "{}") || {};
    } catch {
      cache = {};
    }
    const paneVisible = Boolean(document.querySelector(".filter-group .filter-title, .search-advanced-pane.brown"));
    const fresh = getSearchedStats();
    if (fresh.length || paneVisible) {
      if (JSON.stringify(cache[key] || []) !== JSON.stringify(fresh)) {
        cache[key] = fresh;
        try {
          sessionStorage.setItem(SEARCHED_KEY, JSON.stringify(cache));
        } catch {
          /* storage full or blocked */
        }
      }
      return fresh;
    }
    return Array.isArray(cache[key]) ? cache[key] : [];
  }

  /**
   * Stat filter ids of the current search, read from the URL. The trade site packs
   * the whole query into the URL ("…/search/poe2/League/H4sI…" = gzip + base64url JSON),
   * so this works on /live pages and with hidden filters, independent of the filter pane.
   */
  async function decodeUrlQuery(segment) {
    if (!/^H4sI/.test(segment || "") || typeof DecompressionStream !== "function") return null;
    const b64 = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return JSON.parse(await new Response(stream).text());
  }

  /** Reads the current search (stat ids, upgrade weights). state.upgradeReady settles when done. */
  function loadUrlStatIds() {
    const key = info()?.queryId || "";
    if (state.urlStats.key === key) return Promise.resolve(state.upgradeReady);
    state.urlStats = { key, ids: [] };
    // Set at once, so a request arriving meanwhile ("get-search-name") waits for this search.
    state.upgradeReady = readSearch(key).catch((err) => console.info("[TradeDeck] Upgrade-Suche nicht lesbar", err));
    return state.upgradeReady;
  }

  async function readSearch(key) {
    let ids = [];
    let packed = null;
    try {
      const q = await decodeUrlQuery(key);
      packed = q;
      const query = q?.query || q; // full {query:{…}} or the bare query object
      for (const group of Array.isArray(query?.stats) ? query.stats : []) {
        if (group?.disabled || group?.type === "not") continue;
        for (const f of Array.isArray(group?.filters) ? group.filters : []) {
          if (f?.id && !f.disabled) ids.push(String(f.id));
        }
      }
    } catch {
      ids = []; // not a packed query (short search id) or unreadable
    }
    if (state.urlStats.key !== key) return; // search changed meanwhile
    state.urlStats = { key, ids: [...new Set(ids)] };
    if (ids.length) queueHighlight();
    await loadUpgrade(key, packed);
  }

  // ---------- upgrade search (weighted sum) ----------
  const EMPTY_UPGRADE = { key: null, body: null, weights: [], min: null, texts: {}, labels: {}, base: null, baseLabel: "" };

  /** True when the filter pane shows a "Weighted Sum" stat group. */
  const weightedPaneVisible = () =>
    [...document.querySelectorAll(".filter-group-header, .filter-group .filter-title, .filter-group-select, .multiselect__single")].some(
      (el) => !el.closest(".row[data-id]") && /\bweight(?:ed)?\b|gewicht/i.test(el.textContent || "")
    );

  /**
   * The full query of the current search ({ query, sort }): packed in the URL, or the
   * state the page embeds on load. After in-page navigation to another weighted search
   * that state is stale, so the search's own page is read instead.
   */
  async function searchBodyFor(key, packed) {
    if (packed) return Up.asSearchBody(packed);
    if (!key) return null;
    if (key === state.initialQueryId) {
      const q = Up.queryFromScripts(document);
      if (q) return Up.asSearchBody(q);
    }
    if (!weightedPaneVisible()) return null;
    const page = info();
    if (!page) return null;
    const res = await fetch(page.canonical, { credentials: "include", headers: { Accept: "text/html" } });
    if (!res.ok) return null;
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const q = Up.queryFromScripts(doc);
    return q ? Up.asSearchBody(q) : null;
  }

  async function loadUpgrade(key, packed) {
    const body = await searchBodyFor(key, packed);
    if (state.urlStats.key !== key) return; // search changed meanwhile
    const parsed = Up.extractWeights(body);
    const weights = Up.flatWeights(parsed);
    if (!weights.length) {
      state.upgrade = { ...EMPTY_UPGRADE, key };
      queueHighlight();
      return;
    }
    state.upgrade = { ...EMPTY_UPGRADE, key, body, weights, min: parsed.groups[0]?.min ?? null };
    await loadUpgradeBase();
    queueHighlight();
    const page = info();
    try {
      const res = await chrome.runtime.sendMessage({ type: "trade-stat-texts", game: page?.game, ids: weights.map((w) => w.id) });
      if (state.upgrade.key !== key || !res?.ok) return;
      const texts = {};
      for (const [id, t] of Object.entries(res.texts || {})) texts[id] = normalizeStat(t);
      state.upgrade = { ...state.upgrade, texts, labels: res.texts || {} };
      queueHighlight();
    } catch {
      /* scores then only use mod lines that carry the stat id */
    }
    console.info(`[TradeDeck] Upgrade-Suche erkannt: ${weights.length} Gewichte`);
  }

  /** Score of the compare item, set in the side panel for the saved search of this page. */
  async function loadUpgradeBase() {
    const url = info()?.canonical;
    const saved = (await Store.get("searches")).find((s) => s.url === url && s.upgrade);
    const cur = saved?.upgrade?.current;
    state.upgrade.base = typeof cur?.score === "number" && cur.score > 0 ? cur.score : null;
    state.upgrade.baseLabel = cur?.label || "";
    state.upgrade.baseFromBuild = false;
  }

  /**
   * No compare item set for this upgrade search, but a build is active: score the
   * build's own item in the listings' slot with PoB's weights (for two rings the
   * weaker one – that's the one you would replace).
   */
  function upgradeBaseFromBuild(rows) {
    const u = state.upgrade;
    if (!state.build || !u.weights.length || (u.base !== null && !u.baseFromBuild)) return;
    if (!Object.keys(u.texts).length) return; // stat texts still loading
    const items = state.build.data.items || [];
    const row = rows.find((r) => text(r.querySelector(SELECTORS.typeLine)) || getItem(r));
    const slots = row ? Build.slotsFor(text(row.querySelector(SELECTORS.typeLine)) || getItem(row), items, state.build.data.game) : [];
    const worn = items.filter((it) => slots.includes(it.slot));
    if (!worn.length) return;
    const scored = worn
      .map((it) => ({ it, score: Up.scoreLines(Build.itemLines(it, normalizeStat, modLineValue), u.weights, u.texts, matchesStat).score }))
      .sort((a, b) => a.score - b.score);
    const pick = scored[0];
    if (!(pick.score > 0)) return;
    u.base = pick.score;
    u.baseLabel = `Build „${state.build.name}“ · ${pick.it.slotLabel || pick.it.slot}: ${pick.it.name}`;
    u.baseFromBuild = true;
  }

  /**
   * Everything TradeDeck reads from a result row, read once and cached until the row
   * itself changes (see the MutationObserver in init): its mod lines with normalised
   * text, value and the stat ids each line carries, and the price text.
   * `extra` lines are not regular mod lines (pseudo totals, stat ids outside a mod line).
   */
  const rowCache = new WeakMap();
  function rowData(row) {
    let d = rowCache.get(row);
    if (d) return d;
    const mods = getModLines(row);
    const near = (a, b) => a === b || a.contains(b) || b.contains(a);
    const fields = [...row.querySelectorAll("[data-field^='stat.']")];
    const extra = [...row.querySelectorAll(".pseudoMod"), ...fields].filter(
      (el, i, all) => !mods.some((l) => near(l, el)) && !all.some((o, j) => j < i && near(o, el))
    );
    const all = [...mods, ...extra];
    const ids = new Map(all.map((l) => [l, []]));
    for (const el of fields) {
      const line = all.find((l) => near(l, el));
      if (line) ids.get(line).push(el.getAttribute("data-field").slice(5));
    }
    const lines = all.map((el, i) => {
      const raw = getModText(el);
      return { el, raw, norm: normalizeStat(raw), value: modLineValue(raw), ids: ids.get(el), extra: i >= mods.length };
    });
    d = { lines, price: getPrice(row) };
    rowCache.set(row, d);
    return d;
  }

  /** Weighted score of a row ({ score, parts }), or null when not an upgrade search / nothing matched yet. */
  function rowUpgradeScore(row) {
    const u = state.upgrade;
    if (!u.weights.length) return null;
    const res = Up.scoreLines(rowData(row).lines, u.weights, u.texts, matchesStat);
    return res.parts.length ? res : null;
  }

  const fmtScore = (v) => (Math.round(v * 10) / 10).toLocaleString("de-DE");

  function renderUpgrade(rows) {
    upgradeBaseFromBuild(rows);
    const u = state.upgrade;
    if (!u.weights.length) {
      document.querySelectorAll(".td-wscore, .td-ws-best-tag").forEach((n) => n.remove());
      document.querySelectorAll(".td-ws-best").forEach((n) => n.classList.remove("td-ws-best"));
      document.getElementById("td-upgrade-bar")?.remove();
      return;
    }
    const visible = rows.filter((r) => !r.classList.contains("td-hide-non-instant"));
    const scored = visible.map((row) => ({ row, res: rowUpgradeScore(row) }));
    let best = null;
    for (const x of scored) if (x.res && (!best || x.res.score > best.res.score)) best = x;
    const bestIsUpgrade = best && (u.base === null || best.res.score > u.base);

    for (const { row, res } of scored) {
      let badge = row.querySelector(".td-wscore");
      if (!res) {
        badge?.remove();
        row.querySelector(".td-ws-best-tag")?.remove();
        row.classList.remove("td-ws-best");
        continue;
      }
      const delta = u.base !== null ? Up.deltaText(res.score, u.base) : "";
      const up = u.base === null ? null : res.score > u.base;
      const isBest = Boolean(bestIsUpgrade && best.row === row && scored.filter((x) => x.res).length > 1);
      const key = JSON.stringify([res.score, delta, isBest, Object.keys(u.labels).length]);
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "td-wscore";
        const priceEl = row.querySelector(SELECTORS.price);
        if (priceEl) priceEl.after(badge);
        else row.append(badge);
      }
      if (badge.dataset.key !== key) {
        badge.dataset.key = key;
        badge.classList.toggle("td-wscore--up", up === true);
        badge.classList.toggle("td-wscore--down", up === false);
        const s = document.createElement("span");
        s.className = "td-wscore-sum";
        s.textContent = `Σ ${fmtScore(res.score)}`;
        badge.replaceChildren(s);
        if (delta) {
          const d = document.createElement("span");
          d.className = "td-wscore-delta";
          d.textContent = up ? `▲ ${delta} vs. dein Item` : `▼ ${delta} · kein Upgrade`;
          badge.append(d);
        }
        badge.title = [
          "Upgrade-Score (Wert × Gewicht):",
          ...res.parts.map((p) => `${u.labels[p.id] || p.id}: ${fmtScore(p.value)} × ${p.weight} = ${fmtScore(p.value * p.weight)}`),
          `Σ ${fmtScore(res.score)}`,
          u.base !== null ? `Dein Item${u.baseLabel ? ` (${u.baseLabel})` : ""}: Σ ${fmtScore(u.base)}` : ""
        ]
          .filter(Boolean)
          .join("\n");
      }
      row.classList.toggle("td-ws-best", isBest);
      let tag = row.querySelector(".td-ws-best-tag");
      if (isBest && !tag) {
        tag = document.createElement("div");
        tag.className = "td-ws-best-tag";
        tag.textContent = "▲ Bestes Upgrade";
        row.append(tag);
      } else if (!isBest) tag?.remove();
    }
    updateUpgradeBar(visible, best);
  }

  function updateUpgradeBar(rows, best) {
    const u = state.upgrade;
    const container =
      rows[0]?.parentElement ||
      document.querySelector(SELECTORS.resultRow)?.parentElement ||
      document.querySelector(SELECTORS.resultContainer);
    if (!container) return;
    let bar = document.getElementById("td-upgrade-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "td-upgrade-bar";
    }
    // Sits above the "⚡ Nur Instant Buyout" bar, if that one is shown.
    const anchor = document.getElementById("td-sort-bar")?.nextElementSibling === container ? document.getElementById("td-sort-bar") : container;
    if (bar.nextElementSibling !== anchor) anchor.before(bar);
    const parts = [`${u.weights.length} Gewichte`];
    if (u.base !== null) parts.push(`Dein Item${u.baseLabel ? ` (${u.baseLabel})` : ""}: Σ ${fmtScore(u.base)}`);
    if (best?.res) {
      const d = u.base !== null ? Up.deltaText(best.res.score, u.base) : "";
      parts.push(`Bestes Angebot: Σ ${fmtScore(best.res.score)}${d ? ` (${d})` : ""}`);
    }
    const hint = u.base === null ? "Vergleichs-Item: in der TradeDeck-Seitenleiste bei dieser Suche auf ⬆ klicken." : "";
    const key = JSON.stringify([parts, hint]);
    if (bar.dataset.key === key) return;
    bar.dataset.key = key;
    const title = document.createElement("b");
    title.textContent = "⬆ Upgrade-Suche";
    const info2 = document.createElement("span");
    info2.textContent = parts.join(" · ");
    bar.replaceChildren(title, info2);
    if (hint) {
      const h = document.createElement("span");
      h.className = "td-upgrade-hint";
      h.textContent = hint;
      bar.append(h);
    }
  }

  // ---------- active build: better or worse than your item? ----------
  // Without PoB weights: estimate (EHP from life/ES/resistances, DPS only as a tendency).
  // With weights (upgrade search) the exact score above is used instead, against the
  // build's own item (upgradeBaseFromBuild).
  function renderBuild(rows) {
    // The page moved to the other game (PoE 1 <-> PoE 2): look the build up again.
    const game = info()?.game || null;
    if (game !== state.buildGame) {
      state.buildGame = game;
      loadActiveBuild().then(queueHighlight);
    }
    const b = state.build;
    // With PoB weights the exact score counts; the estimate then only adds the warnings.
    const exact = state.upgrade.weights.length > 0;
    if (!b) {
      document.querySelectorAll(".td-build").forEach((n) => n.remove());
    }
    updateBuildBar(rows);
    if (!b) return;

    for (const row of rows) {
      const res = rowCompare(row);
      let badge = row.querySelector(".td-build");
      if (!res || (exact ? !res.warnings.length : !res.ehp && !res.dps.trend)) {
        badge?.remove();
        continue;
      }
      const pct = res.ehp ? Math.round(res.ehp.pct * 10) / 10 : null;
      const key = JSON.stringify([b.name, res.label, pct, res.dps.trend, res.warnings, exact]);
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "td-build";
        const anchor = row.querySelector(".td-wscore") || row.querySelector(SELECTORS.price);
        if (anchor) anchor.after(badge);
        else row.append(badge);
      }
      if (badge.dataset.key === key) continue;
      badge.dataset.key = key;

      const part = (cls, label, value) => {
        const sp = document.createElement("span");
        sp.className = `td-build-part ${cls}`;
        sp.textContent = `${label} ${value}`;
        return sp;
      };
      const warn = res.warnings.length ? part("td-build--warn", "⚠", res.warnings.join(" · ")) : null;
      if (warn) warn.title = "Mit diesem Tausch fällt die Resistenz unter dein Cap.";
      const parts = [];
      if (!exact && pct !== null && (Math.abs(pct) >= 0.5 || res.ehp.parts.length)) {
        const dir = Math.abs(pct) < 0.5 ? "eq" : pct > 0 ? "up" : "down";
        const val = dir === "eq" ? "± 0 %" : `${pct > 0 ? "▲ +" : "▼ −"}${Math.abs(pct).toLocaleString("de-DE")} %`;
        parts.push(part(`td-build--${dir}`, "🛡 EHP", val));
      }
      const t = res.dps.trend;
      if (!exact) parts.push(part(`td-build--${t > 0 ? "up" : t < 0 ? "down" : "eq"} td-build-trend`, "⚔ DPS", t > 0 ? "▲" : t < 0 ? "▼" : "±"));
      if (warn) parts.push(warn);
      badge.replaceChildren(...parts);
      badge.title = [
        `Vergleich mit deinem Item: ${res.label}`,
        `Build „${b.name}“ (${b.data.title.replace(/^PoB:\s*/, "")})`,
        res.ehp
          ? `EHP: ${pct > 0 ? "+" : ""}${pct} %${res.ehp.value ? ` → ≈ ${Build.short(res.ehp.value)}` : ""}${res.ehp.parts.length ? ` (${res.ehp.parts.join(", ")})` : ""}`
          : "EHP: Build ohne Leben/ES-Werte",
        `DPS: ${t > 0 ? "eher mehr" : t < 0 ? "eher weniger" : "kaum Unterschied"} – grobe Tendenz aus Angriffs-/Zauber-Mods`,
        "",
        "Schätzung ohne Path-of-Building-Rechnung.",
        "Genau: in PoB „Trade for these items“ öffnen – TradeDeck rechnet dann mit den PoB-Gewichten."
      ].join("\n");
    }
  }

  /** Estimate of a row against the active build (see TDBuild.compare), or null. */
  function rowCompare(row) {
    if (!state.build) return null;
    const data = rowData(row);
    const typeLine = text(row.querySelector(SELECTORS.typeLine)) || getItem(row);
    data.defences ||= getDefences(row);
    const lines = data.lines.filter((l) => !l.extra);
    return Build.compare(state.build.data, lines, typeLine, normalizeStat, modLineValue, data.defences);
  }

  /** How much better a listing is than your item ({ pct, dpsUp }), or null if unknown. */
  function rowGain(row) {
    const u = state.upgrade;
    if (!u.weights.length) return Build.gain(rowCompare(row));
    if (!(u.base > 0) || !rowData(row).lines.length) return null;
    return Build.gain(null, { score: rowUpgradeScore(row)?.score ?? 0, base: u.base });
  }

  /** Marks the listing with the most improvement per price. */
  function renderValue(rows) {
    const game = info()?.game;
    let best = null;
    const visible = rows.filter((r) => !r.classList.contains("td-hide-non-instant"));
    if (visible.length > 1) {
      for (const row of visible) {
        const gain = rowGain(row);
        if (!gain || !(gain.pct >= 0.5)) continue;
        const price = state.ninja
          ? Number(row.dataset.tdValue)
          : Store.hitPriceValue({ price: rowData(row).price, game });
        if (!(price > 0)) continue;
        const ratio = gain.pct / price;
        if (!best || ratio > best.ratio) best = { row, ratio, pct: gain.pct };
      }
    }
    for (const row of rows) {
      const on = best?.row === row;
      let tag = row.querySelector(".td-value-tag");
      if (on && !tag) {
        tag = document.createElement("div");
        tag.className = "td-value-tag";
        tag.textContent = "★ Bestes Upgrade je Preis";
        row.classList.add("td-value-row");
        row.append(tag);
      } else if (!on && tag) {
        tag.remove();
        row.classList.remove("td-value-row");
      }
      if (on) tag.title = `+${Math.round(best.pct)} % gegenüber deinem Item, je Preis das beste Angebot auf dieser Seite`;
    }
  }

  /** Cheapest price seen today on the page of a saved search. */
  let recordedPrice = "";
  function recordPrice(rows) {
    const snap = state.ninja;
    // Only once the page has settled on this search (rows of the previous one are gone).
    if (!snap || !state.savedId || state.liveArmedFor !== info()?.canonical) return;
    let min = null;
    for (const row of rows) {
      if (row.classList.contains("td-hide-non-instant")) continue;
      const v = Number(row.dataset.tdValue);
      if (v > 0 && (min === null || v < min)) min = v;
    }
    const key = `${state.savedId}|${min}`;
    if (min === null || key === recordedPrice) return;
    recordedPrice = key;
    Store.addPrice(state.savedId, { v: min, cur: snap.primary, label: Pricing.formatPrimary(min, snap) }).catch(() => {});
  }

  function updateBuildBar(rows) {
    const b = state.build;
    let bar = document.getElementById("td-build-bar");
    if (!b || !rows.length) {
      bar?.remove();
      return;
    }
    const container = rows[0].parentElement;
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "td-build-bar";
    }
    const upBar = document.getElementById("td-upgrade-bar");
    const anchor = upBar && upBar.parentElement === container.parentElement ? upBar : container;
    if (bar.nextElementSibling !== anchor) anchor.before(bar);
    const sum = Build.summary(b.data.stats);
    const nums = [sum.dps !== null ? `⚔ ${Build.short(sum.dps)} DPS` : "", sum.ehp !== null ? `🛡 ${Build.short(sum.ehp)} EHP` : ""].filter(Boolean);
    const exact = state.upgrade.weights.length > 0;
    const mode = exact
      ? state.upgrade.baseFromBuild
        ? "Genau: PoB-Gewichte gegen dein Item"
        : "PoB-Gewichte aktiv"
      : "Schätzung je Slot (EHP aus Leben/ES/Res, DPS als Tendenz)";
    const key = JSON.stringify([b.name, nums, mode]);
    if (bar.dataset.key === key) return;
    bar.dataset.key = key;
    const title = document.createElement("b");
    title.textContent = `Build „${b.name}“`;
    const info2 = document.createElement("span");
    info2.textContent = [...nums, mode].join(" · ");
    bar.replaceChildren(title, info2);
  }

  /** Lines of a row that carry one of the searched stat ids (data-field="stat.<id>"). */
  function idMatchedLines(row) {
    const want = state.urlStats.ids;
    if (!want.length) return [];
    return rowData(row).lines.filter((l) => l.ids.some((id) => want.includes(id)));
  }

  /** Values of the searched stat filters on this item ({ "# to maximum life": 98, … }); lines matching one filter add up. */
  function getSearchedStatValues(row) {
    const stats = {};
    const searched = currentSearchedStats();
    if (searched.length) {
      const lines = rowData(row).lines.filter((l) => !l.extra);
      for (const f of searched) {
        let sum = null;
        for (const l of lines) {
          if (l.value !== null && matchesStat(l.norm, f)) sum = (sum ?? 0) + l.value;
        }
        if (sum !== null) stats[f] = Math.round(sum * 100) / 100;
      }
    }
    // Exact match by stat id from the URL – covers /live pages without a filter pane.
    for (const { value, norm } of idMatchedLines(row)) {
      if (value === null || !norm) continue;
      if (Object.keys(stats).some((k) => matchesStat(norm, k))) continue; // already counted by text
      stats[norm] = Math.round(((stats[norm] ?? 0) + value) * 100) / 100;
    }
    return Object.keys(stats).length ? stats : null;
  }

  function handleNewRow(row) {
    const id = row.dataset.id;
    if (!id || state.seenRows.has(id)) return;
    state.seenRows.add(id);

    const page = info();
    // Rows present when a search opens are not "new" – only alert for later arrivals.
    if (!page?.live || page.canonical !== state.liveArmedFor) return;
    if (state.settings.forceInstantBuyout && isNonInstantRow(row)) return;

    row.classList.add("td-live-hit");
    let ninja = null;
    let priceVal = null;
    const snap = state.ninja;
    if (snap) {
      const val = Pricing.toPrimary(Pricing.parsePrice(getPrice(row)), snap);
      if (typeof val === "number" && Number.isFinite(val)) priceVal = val;
      const name = text(row.querySelector(SELECTORS.itemName));
      const baseType = text(row.querySelector(SELECTORS.typeLine));
      const nv = Pricing.uniqueValue(name, snap, baseType);
      if (nv !== null) {
        const dev = Pricing.deviation(val, nv);
        const pct = dev !== null ? Math.round(dev * 100) : null;
        const cls =
          dev === null ? "fair" : dev <= -0.1 ? "good" : dev >= 0.25 ? "bad" : dev >= 0.1 ? "warn" : "fair";
        ninja = { price: Pricing.formatPrimary(nv, snap), pct, cls };
      }
    }
    announceHit(row, page, ninja, priceVal);
  }

  /**
   * Stores a Live hit and rings for it. With "only upgrades" on, hits that are not
   * good enough still show up in the Tracker, but stay silent.
   */
  function announceHit(row, page, ninja, priceVal, waits = [300, 900]) {
    const id = row.dataset.id;
    let alert = true;
    if (state.settings.liveUpgradeOnly && (state.build || state.upgrade.weights.length)) {
      // The mod lines can render a moment after the row: decide once they are there.
      if (!rowData(row).lines.length && waits.length) {
        setTimeout(() => {
          rowCache.delete(row);
          announceHit(row, page, ninja, priceVal, waits.slice(1));
        }, waits[0]);
        return;
      }
      alert = Build.worthAlert(rowGain(row), Number(state.settings.liveUpgradeMin) || 0);
    }
    const wantSound = alert && Boolean(state.settings.liveSound);
    const stats = getSearchedStatValues(row);
    const wscore = rowUpgradeScore(row)?.score ?? null;
    // The trade site can render the mod lines a moment after the row itself:
    // read the stats again shortly afterwards and hand them in late.
    if (!stats || (state.upgrade.weights.length && wscore === null)) retryLiveHitStats(row, id, page.canonical);
    Promise.resolve(
      chrome.runtime.sendMessage({
        type: "live-hit",
        game: page.game,
        rowId: id,
        item: getItem(row) || "Neues Angebot",
        price: getPrice(row),
        priceVal,
        seller: getSeller(row),
        url: location.href,
        search: page.canonical,
        stats,
        wscore,
        ninja,
        notify: alert && Boolean(state.settings.liveNotifications),
        sound: wantSound
      })
    )
      .then((res) => {
        // Fallback: if neither offscreen audio nor an open panel played the sound, play locally in this tab.
        if (wantSound && !res?.soundPlayed) playAlertSound();
      })
      .catch(() => {
        if (wantSound) playAlertSound();
      });
  }

  function retryLiveHitStats(row, rowId, search, delays = [250, 800, 2000, 5000]) {
    if (!delays.length) {
      console.info("[TradeDeck] Live-Treffer ohne Stat-Werte", {
        rowId,
        searched: currentSearchedStats(),
        lines: rowData(row).lines.map((l) => l.raw)
      });
      return;
    }
    setTimeout(() => {
      const stats = row.isConnected ? getSearchedStatValues(row) : null;
      const wscore = row.isConnected ? rowUpgradeScore(row)?.score ?? null : null;
      if (!stats && wscore === null) return retryLiveHitStats(row, rowId, search, delays.slice(1));
      chrome.runtime.sendMessage({ type: "live-hit-stats", rowId, search, stats, wscore })?.catch?.(() => {});
      // One part still missing (e.g. stat texts not loaded yet): keep trying for it.
      if ((!stats || (state.upgrade.weights.length && wscore === null)) && delays.length > 1) {
        retryLiveHitStats(row, rowId, search, delays.slice(1));
      }
    }, delays[0]);
  }

  function scanRows() {
    document.querySelectorAll(SELECTORS.resultRow).forEach(handleNewRow);
  }

  // ---------- searched-mod highlighting ----------
  // 1-click +/− mod filter buttons: temporarily disabled. Set to true to bring them back.
  const MOD_ACTIONS_ENABLED = false;

  function ensureModActions(line, rawText, isHit) {
    line.classList.add("td-mod-line");
    let acts = line.querySelector(":scope > .td-mod-acts");
    if (!acts) {
      acts = document.createElement("span");
      acts.className = "td-mod-acts";
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "td-mod-btn td-mod-add";
      addBtn.textContent = "+";
      addBtn.title = "Mod zum Suchfilter hinzufügen";
      addBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (addStatFilter(acts.dataset.mod || rawText)) {
          addBtn.textContent = "✓";
          setTimeout(() => (addBtn.textContent = "+"), 700);
        }
      });
      const rmBtn = document.createElement("button");
      rmBtn.type = "button";
      rmBtn.className = "td-mod-btn td-mod-rm";
      rmBtn.textContent = "−";
      rmBtn.title = "Mod aus Suchfilter entfernen";
      rmBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (removeStatFilter(acts.dataset.mod || rawText)) {
          rmBtn.textContent = "✓";
          setTimeout(() => (rmBtn.textContent = "−"), 700);
        }
      });
      acts.append(addBtn, rmBtn);
      line.append(acts);
    }
    acts.dataset.mod = rawText;
    acts.classList.toggle("td-mod-acts--active", Boolean(isHit));
  }

  function highlightRow(row, searched) {
    const on = state.settings.highlightMods;
    const byId = idMatchedLines(row);

    for (const l of rowData(row).lines) {
      if (l.extra && !byId.includes(l)) continue;
      const isHit = byId.includes(l) || searched.some((f) => matchesStat(l.norm, f));
      l.el.classList.toggle("td-mod-hit", Boolean(on && isHit));
      if (MOD_ACTIONS_ENABLED && !l.extra) ensureModActions(l.el, l.raw, Boolean(isHit));
    }
  }

  // ---------- poe.ninja prices & cheapest listing ----------
  async function loadNinja() {
    const page = info();
    const key = page ? `${page.game}:${page.league}` : "";
    if (!state.settings.ninjaPrices || !page || key === state.ninjaKey) return;
    state.ninjaKey = key;
    state.ninja = null;
    state.ninjaError = "";
    try {
      const res = await chrome.runtime.sendMessage({ type: "ninja-snapshot", game: page.game, league: page.league });
      if (state.ninjaKey !== key) return; // search changed meanwhile
      if (res?.ok) state.ninja = res.snapshot;
      else state.ninjaError = res?.error || "poe.ninja nicht erreichbar";
    } catch (err) {
      state.ninjaError = String(err.message || err);
    }
    // After an error try again in a minute instead of never.
    if (state.ninjaError) {
      setTimeout(() => {
        if (state.ninjaKey === key && !state.ninja) {
          state.ninjaKey = "";
          loadNinja();
        }
      }, 60e3);
    }
    queueHighlight();
  }

  function priceBadge(row) {
    let badge = row.querySelector(".td-price");
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "td-price";
      const priceEl = row.querySelector(SELECTORS.price);
      if (priceEl) priceEl.after(badge);
      else row.appendChild(badge);
    }
    return badge;
  }

  function renderInlineConversion(row, conv) {
    const existing = row.querySelector(".td-price-inline");
    if (!conv) {
      existing?.remove();
      return;
    }
    const priceEl = row.querySelector(SELECTORS.price);
    if (!priceEl) return;
    const key = `${conv.amountText}|${conv.unit}|${conv.icon}`;
    let el = existing;
    if (!el) {
      el = document.createElement("span");
      el.className = "td-price-inline";
      // Place directly beside the Asking/Exact Price (before any "Fee:" line if inside priceEl).
      const feeNode = [...priceEl.children].find((c) => /\b(?:fee|gebühr|item is|in demand)\b/i.test(c.textContent));
      if (feeNode) feeNode.before(el);
      else priceEl.append(el);
    }
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.replaceChildren();
      el.append(`(≈ ${conv.amountText}× `);
      if (conv.icon) {
        const img = document.createElement("img");
        img.className = "td-cur-icon";
        img.src = conv.icon;
        img.alt = conv.name;
        el.append(img, " ");
      }
      el.append(`${conv.name})`);
    }
  }

  function priceAll(rows) {
    const snap = state.ninja;
    const on = state.settings.ninjaPrices && snap;
    const instantOnly = Boolean(state.settings.forceInstantBuyout);
    let cheapest = null;
    let hiddenNonInstant = 0;

    for (const [i, row] of rows.entries()) {
      const hideRow = instantOnly && isNonInstantRow(row);
      row.classList.toggle("td-hide-non-instant", hideRow);
      if (hideRow) {
        hiddenNonInstant++;
        row.classList.remove("td-cheapest");
        row.dataset.tdValue = "";
        row.dataset.tdDev = "";
        continue;
      }

      const old = row.querySelector(".td-price");
      if (!on) {
        row.classList.remove("td-cheapest");
        row.dataset.tdValue = "";
        row.dataset.tdDev = "";
        renderInlineConversion(row, null);
        // Prices switched on but poe.ninja failed: say so once, at the first listing.
        if (i === 0 && state.settings.ninjaPrices && state.ninjaError) {
          const badge = priceBadge(row);
          const msg = `⚠ poe.ninja-Preise nicht geladen: ${state.ninjaError}`;
          if (badge.dataset.key !== msg) {
            badge.dataset.key = msg;
            badge.className = "td-price td-price--error";
            badge.textContent = msg;
            badge.title = "TradeDeck versucht es jede Minute erneut.";
          }
        } else {
          old?.remove();
        }
        continue;
      }
      const price = Pricing.parsePrice(rowData(row).price);
      const value = Pricing.toPrimary(price, snap);
      row.dataset.tdValue = value ?? "";

      const listedId = price ? Pricing.resolveCurrency(price.currency, snap) : null;
      const conv = value !== null ? Pricing.conversionInfo(value, listedId, snap) : null;
      renderInlineConversion(row, conv);

      const parts = [];
      const name = text(row.querySelector(SELECTORS.itemName));
      const baseType = text(row.querySelector(SELECTORS.typeLine));
      const ninjaValue = Pricing.uniqueValue(name, snap, baseType);
      row.dataset.tdDev = "";
      let cls = "";
      if (ninjaValue !== null) {
        const primaryLabel = Pricing.formatPrimary(ninjaValue, snap);
        const sameUnitLabel = listedId ? Pricing.formatUnit(ninjaValue, listedId, snap) : "";
        const ninjaPriceText =
          sameUnitLabel && sameUnitLabel !== primaryLabel ? `${sameUnitLabel} (${primaryLabel})` : primaryLabel;
        const dev = Pricing.deviation(value, ninjaValue);
        row.dataset.tdDev = dev !== null ? String(dev) : "";
        let verdict = "";
        if (dev !== null) {
          const pct = Math.round(dev * 100);
          if (dev >= 0.25) {
            verdict = `+${pct} % über Marktwert`;
            cls = "td-price--bad";
          } else if (dev >= 0.1) {
            verdict = `+${pct} % über Marktwert`;
            cls = "td-price--warn";
          } else if (dev <= -0.1) {
            verdict = `−${Math.abs(pct)} % unter Marktwert`;
            cls = "td-price--good";
          } else {
            verdict = pct === 0 ? "Marktwert" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)} % Marktwert`;
            cls = "td-price--fair";
          }
        }
        parts.push({ text: `poe.ninja: ${ninjaPriceText}`, sub: verdict, ninja: true });
      }

      if (!parts.length) {
        old?.remove();
      } else {
        const badge = priceBadge(row);
        const key = JSON.stringify(parts);
        if (badge.dataset.key !== key) {
          badge.dataset.key = key;
          badge.replaceChildren(
            ...parts.map((p) => {
              const span = document.createElement("span");
              span.className = p.ninja ? "td-price-ninja" : "td-price-base";
              if (p.ninja) {
                span.title = "Klicken: Infos zum poe.ninja-Preis";
                span.tabIndex = 0;
                span.setAttribute("role", "button");
                const top = document.createElement("span");
                top.className = "td-price-ninja-head";
                const icon = document.createElement("i");
                icon.className = "td-ninja-icon";
                icon.setAttribute("aria-label", "poe.ninja");
                top.append(icon, p.text);
                span.append(top);
                if (p.sub) {
                  const sub = document.createElement("span");
                  sub.className = "td-price-ninja-sub";
                  sub.textContent = p.sub;
                  span.append(sub);
                }
              } else {
                span.append(p.text);
              }
              return span;
            })
          );
        }
        badge.className = `td-price ${cls}`.trim();
      }

      if (value !== null && (!cheapest || value < cheapest.value)) {
        cheapest = { row, value };
      }
    }

    const visibleRows = rows.filter((r) => !r.classList.contains("td-hide-non-instant"));
    for (const row of rows) {
      const isCheapest = cheapest?.row === row && visibleRows.length > 1;
      row.classList.toggle("td-cheapest", isCheapest);
      let tag = row.querySelector(".td-cheapest-tag");
      if (isCheapest && !tag) {
        tag = document.createElement("div");
        tag.className = "td-cheapest-tag";
        tag.textContent = "◆ Günstigstes Angebot";
        row.append(tag); // positioned via CSS, not part of the row's layout
      } else if (!isCheapest) {
        tag?.remove();
      }
    }

    updateResultBar(visibleRows, hiddenNonInstant);
  }

  // ---------- result info bar above the results ("⚡ Nur Instant Buyout") ----------
  function ensureResultBar(container) {
    let bar = document.getElementById("td-sort-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "td-sort-bar";
      const instantPill = document.createElement("span");
      instantPill.className = "td-instant-pill";
      bar.append(instantPill);
    }
    if (bar.nextElementSibling !== container) {
      container.before(bar);
    }
    return bar;
  }

  function updateResultBar(rows, hiddenNonInstant = 0) {
    const container =
      rows[0]?.parentElement ||
      document.querySelector(SELECTORS.resultRow)?.parentElement ||
      document.querySelector(SELECTORS.resultContainer);
    if (!container) return;

    const showInstant = Boolean(state.settings.forceInstantBuyout) && (hiddenNonInstant > 0 || rows.length > 0);
    if (!showInstant) {
      document.getElementById("td-sort-bar")?.remove();
      return;
    }

    const pill = ensureResultBar(container).querySelector(".td-instant-pill");
    pill.textContent =
      hiddenNonInstant > 0 ? `⚡ Nur Instant Buyout (${hiddenNonInstant} ausgeblendet)` : "⚡ Nur Instant Buyout";
  }

  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

  // ---------- info popover when clicking the ninja icon ----------
  function closeNinjaInfo() {
    document.getElementById("td-ninja-pop")?.remove();
  }

  function ago(ts) {
    const min = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (min < 1) return "gerade eben";
    if (min < 60) return `vor ${min} Min.`;
    const h = Math.round(min / 60);
    return `vor ${h} Std.`;
  }

  function openNinjaInfo(anchor) {
    closeNinjaInfo();
    const snap = state.ninja;
    const row = anchor.closest(SELECTORS.resultRow) || anchor.closest(".row[data-id]");
    if (!snap || !row) return;

    const name = text(row.querySelector(SELECTORS.itemName));
    const baseType = text(row.querySelector(SELECTORS.typeLine));
    const ninjaValue = Pricing.uniqueValue(name, snap, baseType);
    const value = Pricing.toPrimary(Pricing.parsePrice(getPrice(row)), snap);
    const dev = Pricing.deviation(value, ninjaValue);
    const allCurrencies = (v) => Pricing.formatAll(v, snap).join(" · ") || Pricing.formatPrimary(v, snap);

    const pop = document.createElement("div");
    pop.id = "td-ninja-pop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "poe.ninja-Preis");

    const head = document.createElement("div");
    head.className = "td-pop-head";
    const icon = document.createElement("i");
    icon.className = "td-ninja-icon";
    head.append(icon, "Preis von poe.ninja");

    const dl = document.createElement("dl");
    const add = (k, v, cls) => {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      if (cls) dd.className = cls;
      dl.append(dt, dd);
    };
    add("Item", baseType && baseType !== name ? `${name} (${baseType})` : name || "—");
    add("poe.ninja", ninjaValue !== null ? allCurrencies(ninjaValue) : "keine Daten");
    if (value !== null) add("Dieses Angebot", allCurrencies(value));
    if (dev !== null) {
      const pct = Math.round(Math.abs(dev) * 100);
      const verdict = dev > 0 ? "über Marktwert" : dev < 0 ? "unter Marktwert" : "genau Marktwert";
      const devCls = dev <= -0.1 ? "td-good" : dev >= 0.25 ? "td-bad" : dev >= 0.1 ? "td-warn" : "";
      add("Abweichung", pct === 0 ? "genau Marktwert" : `${pct} % ${verdict}`, devCls);
    }
    add("Liga", `${snap.league} · ${snap.game === "poe2" ? "PoE 2" : "PoE 1"}`);
    add("Stand", `${ago(snap.fetchedAt)}${snap.stale ? " (poe.ninja gerade nicht erreichbar)" : ""}`);

    const note = document.createElement("p");
    note.className = "td-pop-note";
    note.textContent =
      "Der Ninja-Preis ist der Marktpreis, den poe.ninja aus gelisteten Stash-Angeboten berechnet (Grundvariante ohne Links oder Korruption). Die Währungsumrechnung nutzt ebenfalls die poe.ninja-Kurse. Angaben ohne Gewähr.";

    const foot = document.createElement("div");
    foot.className = "td-pop-foot";
    const link = document.createElement("a");
    link.href = `https://poe.ninja/${snap.game}/economy`;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "poe.ninja öffnen";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Schließen";
    close.addEventListener("click", closeNinjaInfo);
    foot.append(link, close);

    pop.append(head, dl, note, foot);
    document.body.appendChild(pop);

    // Position next to the icon, kept inside the viewport.
    const r = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
    const top = r.bottom + 8 + h > window.innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 8;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    close.focus({ preventScroll: true });
  }

  document.addEventListener(
    "click",
    (e) => {
      const hit = e.target.closest?.(".td-price-ninja");
      if (hit) {
        e.preventDefault();
        e.stopPropagation();
        if (document.getElementById("td-ninja-pop")) closeNinjaInfo();
        else openNinjaInfo(hit);
        return;
      }
      if (!e.target.closest?.("#td-ninja-pop")) closeNinjaInfo();
    },
    true
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeNinjaInfo();
    if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("td-price-ninja")) {
      e.preventDefault();
      openNinjaInfo(e.target);
    }
  });
  window.addEventListener("scroll", closeNinjaInfo, { passive: true });

  // One pass over the results at most every 150 ms: the trade site changes the DOM in
  // bursts (Live rows, lazy item popups), each of which used to start a full pass.
  let highlightQueued = false;
  let lastHighlight = 0;
  function queueHighlight() {
    if (highlightQueued) return;
    highlightQueued = true;
    const wait = Math.max(0, 150 - (performance.now() - lastHighlight));
    // A plain timer, not requestAnimationFrame: that one waits for the next painted frame
    // and never fires in background tabs (Live searches), so badges came in late.
    setTimeout(runHighlight, wait);
  }

  function runHighlight() {
    highlightQueued = false;
    lastHighlight = performance.now();
    const searched = currentSearchedStats();
    const rows = [...document.querySelectorAll(SELECTORS.resultRow)];
    rows.forEach((row) => highlightRow(row, searched));
    priceAll(rows);
    renderUpgrade(rows);
    renderBuild(rows);
    renderValue(rows);
    recordPrice(rows);
  }

  // ---------- fuzzy search: auto "~" in the "+ Add Stat Filter" input ----------
  // The trade site treats a leading "~" as a fuzzy, word-by-word search
  // ("cold fire res" finds "+#% to Fire and Cold Resistances").
  // Start with a space to search exactly as typed.
  let fuzzyBusy = false;
  document.addEventListener(
    "input",
    (e) => {
      const input = e.target;
      if (fuzzyBusy || !state.settings.fuzzySearch || !(input instanceof HTMLInputElement)) return;
      if (!input.matches(SELECTORS.fuzzyInput) || input.closest("#td-ninja-pop")) return;
      const v = input.value;
      const prev = input.dataset.tdPrev ?? "";
      input.dataset.tdPrev = v;
      // Only when the field goes from empty to text (first key or a paste).
      if (!v || prev || v.startsWith("~") || v.startsWith(" ")) return;
      fuzzyBusy = true;
      input.value = `~${v}`;
      input.dataset.tdPrev = input.value;
      input.setSelectionRange(input.value.length, input.value.length);
      input.dispatchEvent(new Event("input", { bubbles: true })); // let the site's framework see it
      fuzzyBusy = false;
    },
    true
  );

  // ---------- search name & hideout trigger for the side panel ----------
  // "★ Aktuelle Suche speichern" in the side panel pre-fills the name from the search bar.
  // "Hideout" in the Live Tracker clicks the listing's "Travel to Hideout" (or Direct Whisper) button.
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "dock-open") {
      if (msg.position) {
        const pos = normalizeDock(msg.position);
        state.settings.panelPosition = pos;
        document.documentElement.dataset.tdDock = pos;
      }
      setDockOpen(true);
      sendResponse({ ok: true });
      return;
    }
    if (msg?.type === "dock-close") {
      setDockOpen(false);
      sendResponse({ ok: true });
      return;
    }
    if (msg?.type === "dock-toggle") {
      setDockOpen(!dockOpen);
      sendResponse({ ok: true, open: dockOpen });
      return;
    }
    if (msg?.type === "get-search-name") {
      // Waits for the upgrade check of this search, so "save" also stores its weights.
      // Right after navigating, the URL watcher may not have seen the new search yet.
      loadUrlStatIds()
        .catch(() => {})
        .then(() => {
          const u = state.upgrade;
          const upgrade =
            u.weights.length && u.body && u.key === (info()?.queryId || "")
              ? { query: u.body, weights: u.weights, min: u.min }
              : null;
          sendResponse({ name: getSearchName(), priceLimit: getSearchPriceFilter(), upgrade });
        });
      return true;
    }
    if (msg?.type === "trigger-hideout" && msg.rowId) {
      const row = [...document.querySelectorAll(SELECTORS.resultRow)].find((r) => r.dataset.id === msg.rowId);
      if (!row) {
        sendResponse({ ok: false, error: "Angebot nicht mehr sichtbar" });
        return;
      }
      const btn = findTravelButton(row);
      if (!btn) {
        sendResponse({ ok: false, error: "Hideout-Button nicht gefunden" });
        return;
      }
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      if (msg.autoConfirm) autoConfirmTravel(row, btn);
      else delete document.documentElement.dataset.tdAutoConfirm; // close an earlier window right away
      btn.click();
      sendResponse({ ok: true });
    }
  });

  /** The row's travel button: "Travel to Hideout" first, "Direct Whisper" as fallback. */
  function findTravelButton(row) {
    const btns = [...row.querySelectorAll("button, a")];
    return (
      btns.find((b) => /\b(travel to hideout|versteck|hideout)\b/i.test(b.textContent || "")) ||
      btns.find((b) => /\bdirect whisper\b/i.test(b.textContent || "")) ||
      row.querySelector(".whisper-btn, .direct-btn")
    );
  }

  // ---------- Live-Tracker "✈ Sofort-TP" (toggle) ----------
  // For in-demand items the site asks again before travelling. While the toggle is on, a
  // Tracker "Hideout" click always travels: for a few seconds TradeDeck answers that
  // question, whichever form it takes – a confirm() dialog (answered by
  // content/page-confirm.js in the page's own world), a dialog of the page, the button
  // asking for a second click, or just a notice next to the same button.
  // Clicks directly on the trade page are never touched.
  const CONFIRM_WINDOW_MS = 10000;
  const CONFIRM_TEXT = /in demand|are you sure|sure you want|really|anyway|wirklich|sicher|trotzdem|bestätig|confirm/i;
  const YES_BUTTON = /^(?:yes|ok|okay|confirm|continue|proceed|travel|teleport|go|ja|bestätigen|fortfahren|weiter|trotzdem)\b|travel to hideout|travel anyway|trotzdem/i;
  const NO_BUTTON = /\b(?:no|cancel|close|nein|abbrechen|schließen)\b/i;
  const DIALOG_SEL =
    "[role='dialog'], [role='alertdialog'], .modal, [class*='modal'], [class*='dialog'], [class*='confirm'], [class*='popover'], [class*='tooltip']";

  function autoConfirmTravel(row, firstBtn) {
    const startedAt = Date.now();
    const until = startedAt + CONFIRM_WINDOW_MS;
    let reclicked = false;
    // Labels that were already there (e.g. "Item is in demand" in the price box) don't count
    // as the site asking – only notices that appear after the click do.
    const NOTICE_SEL = `${DIALOG_SEL}, [class*='notice'], [class*='warning'], [class*='alert']`;
    const before = new Set(document.querySelectorAll(NOTICE_SEL));
    document.documentElement.dataset.tdAutoConfirm = String(until);
    const btnText = text(firstBtn);
    const yesIn = (box) =>
      [...box.querySelectorAll("button, a, [role='button']")].find((b) => {
        const t = text(b);
        return t && t.length < 40 && YES_BUTTON.test(t) && !NO_BUTTON.test(t);
      });
    const tryConfirm = () => {
      // 1. A dialog of the page asking again.
      for (const d of document.querySelectorAll(DIALOG_SEL)) {
        if (d.closest(OWN_SEL) || (d.closest(SELECTORS.resultRow) && !d.closest("[role='dialog'], [role='alertdialog']"))) continue;
        if (!d.getClientRects().length || !CONFIRM_TEXT.test(d.textContent || "")) continue;
        const yes = yesIn(d);
        if (yes) {
          yes.click();
          return `Dialog: ${text(yes)}`;
        }
      }
      // 2. The row's button now asks for a second click ("Confirm" / "Travel anyway").
      if (row.isConnected) {
        const again = [...row.querySelectorAll("button, a")].find((b) => {
          const t = text(b);
          return t && t !== btnText && CONFIRM_TEXT.test(t) && !NO_BUTTON.test(t);
        });
        if (again) {
          again.click();
          return `Button: ${text(again)}`;
        }
      }
      // 3. The page only shows a notice ("Item is in demand – click again") and keeps the
      //    same button: click the travel button once more.
      if (!reclicked && row.isConnected && Date.now() - startedAt > 250) {
        const notice = [...document.querySelectorAll(NOTICE_SEL)].find(
          (d) =>
            !before.has(d) &&
            !d.closest(OWN_SEL) &&
            d.getClientRects().length &&
            /in demand|gefragt|nachgefragt/i.test(d.textContent || "")
        );
        const btn = firstBtn.isConnected ? firstBtn : findTravelButton(row);
        if (notice && btn && !btn.disabled) {
          reclicked = true;
          btn.click();
          return `erneuter Klick: ${text(btn)}`;
        }
      }
      return "";
    };
    const done = (how) => {
      obs.disconnect();
      console.info(`[TradeDeck] In-Demand-Abfrage automatisch bestätigt (${how})`);
    };
    const obs = new MutationObserver(() => {
      if (Date.now() > until) return obs.disconnect();
      const how = tryConfirm();
      if (how) done(how);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
    setTimeout(() => {
      obs.disconnect();
      if (document.documentElement.dataset.tdAutoConfirm === String(until)) delete document.documentElement.dataset.tdAutoConfirm;
      const asked = document.documentElement.dataset.tdAutoConfirmed;
      if (asked !== undefined) {
        console.info(`[TradeDeck] In-Demand-Abfrage automatisch bestätigt (confirm: ${asked})`);
        delete document.documentElement.dataset.tdAutoConfirmed;
      }
    }, CONFIRM_WINDOW_MS);
  }

  // ---------- floating logo handle & in-page overlay dock (right / left) ----------
  let dockOpen = false;
  let extOrigin = "";
  try {
    extOrigin = new URL(chrome.runtime.getURL("")).origin;
  } catch {
    extOrigin = "";
  }
  const isInPageDock = (pos = state.settings.panelPosition) => pos === "right" || pos === "left";

  function ensureDockFrame() {
    let wrap = document.getElementById("td-dock-frame");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "td-dock-frame";
      const iframe = document.createElement("iframe");
      iframe.id = "td-dock-iframe";
      iframe.title = "PoE TradeDeck";
      iframe.setAttribute("allowtransparency", "true");
      iframe.allow = "autoplay; clipboard-write";
      iframe.src = chrome.runtime.getURL("popup/popup.html?view=dock");
      wrap.append(iframe);
      document.body.appendChild(wrap);
    }
    return wrap;
  }

  function setDockOpen(open) {
    const next = Boolean(open) && isInPageDock();
    dockOpen = next;
    if (next) ensureDockFrame();
    if (next) document.documentElement.dataset.tdDockOpen = "1";
    else delete document.documentElement.dataset.tdDockOpen;
  }

  window.addEventListener("message", (e) => {
    if (extOrigin && e.origin !== extOrigin) return;
    if (e.data?.type === "td-dock-close") setDockOpen(false);
  });

  function ensureDockHandle() {
    if (document.getElementById("td-dock-toggle")) return;
    const btn = document.createElement("button");
    btn.id = "td-dock-toggle";
    btn.type = "button";
    btn.title = "PoE TradeDeck ein-/ausklappen";
    btn.setAttribute("aria-label", "PoE TradeDeck Seitenleiste ein- oder ausklappen");
    const img = document.createElement("img");
    img.src = chrome.runtime.getURL("icons/logo.png");
    img.alt = "TradeDeck";
    btn.append(img);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const pos = state.settings.panelPosition || "right";
      if (isInPageDock(pos)) {
        setDockOpen(!dockOpen);
        return;
      }
      try {
        chrome.runtime
          .sendMessage({
            type: "open-side-panel",
            panelPosition: pos
          })
          ?.catch?.(() => {});
      } catch {
        /* extension context invalidated */
      }
    });
    document.body.appendChild(btn);
  }

  // ---------- sync active trade-site background artwork for the classic skin ----------
  let lastTradeBgUrl = "";
  function detectTradeBackground() {
    const ALLOWED_HOST = /^https:\/\/([a-z0-9-]+\.)?(poecdn\.com|pathofexile2?\.com)\//i;
    const candidates = [
      document.body,
      document.documentElement,
      document.querySelector(".wrapper, #app, #trade, .trade-wrapper, main, body > div")
    ].filter(Boolean);

    let found = "";
    for (const el of candidates) {
      for (const pseudo of [null, "::before", "::after"]) {
        const bg = getComputedStyle(el, pseudo).backgroundImage || "";
        const matches = bg.matchAll(/url\((["']?)(.*?)\1\)/gi);
        for (const m of matches) {
          const raw = (m[2] || "").trim();
          if (!raw || raw.startsWith("data:")) continue;
          try {
            const abs = new URL(raw, location.href).href;
            if (ALLOWED_HOST.test(abs) && !/(sprite|icon|favicon|cursor)/i.test(abs)) {
              found = abs;
              break;
            }
          } catch {
            /* ignore invalid URL */
          }
        }
        if (found) break;
      }
      if (found) break;
    }
    if (found && found !== lastTradeBgUrl) {
      lastTradeBgUrl = found;
      chrome.storage.local.set({ tradeBgUrl: found }).catch?.(() => {});
    }
  }

  // ---------- enforce Instant Buyout status dropdown ----------
  let instantEnforcedKey = "";
  function maybeEnforceInstantDropdown(force = false) {
    if (!state.settings.forceInstantBuyout) {
      instantEnforcedKey = "";
      return;
    }
    const key = info()?.canonical || location.href;
    if (!force && instantEnforcedKey === key) return;
    const res = enforceInstantBuyoutDropdown();
    if (res === "already" || res === "switching") {
      instantEnforcedKey = key;
    }
  }

  // ---------- DOM changes made by TradeDeck itself ----------
  // Badges, bars and popovers TradeDeck adds. Changes inside them (or adding/removing
  // them) must not start another pass over all results.
  const OWN_SEL =
    ".td-price, .td-price-inline, .td-wscore, .td-build, .td-value-tag, .td-cheapest-tag, .td-ws-best-tag, .td-mod-acts, [id^='td-'], [class*='td-dock']";
  const isOwnNode = (n) =>
    n.nodeType === 1 ? n.matches(OWN_SEL) : Boolean(n.parentElement?.closest(OWN_SEL));
  function isOwnMutation(rec) {
    if (rec.target.nodeType === 1 && rec.target.closest(OWN_SEL)) return true;
    const nodes = [...rec.addedNodes, ...rec.removedNodes];
    return nodes.length > 0 && nodes.every(isOwnNode);
  }

  // ---------- boot ----------
  async function init() {
    await loadState();
    ensureDockHandle();
    detectTradeBackground();
    setTimeout(detectTradeBackground, 1500);
    setTimeout(() => maybeEnforceInstantDropdown(), 400);
    setTimeout(() => maybeEnforceInstantDropdown(), 1600);
    scanRows();
    const arm = () => {
      const target = info()?.canonical ?? null;
      state.liveArmedFor = null;
      setTimeout(() => {
        if (info()?.canonical !== target) return;
        state.liveArmedFor = target;
        queueHighlight();
      }, 1500);
    };
    arm();

    queueHighlight();
    loadNinja();
    loadUrlStatIds();
    new MutationObserver((records) => {
      let relevant = false;
      for (const rec of records) {
        if (isOwnMutation(rec)) continue;
        relevant = true;
        const row = rec.target.nodeType === 1 ? rec.target.closest(SELECTORS.resultRow) : null;
        if (row) rowCache.delete(row);
        else searchedMemo.at = 0; // filter pane may have changed
      }
      if (!relevant) return;
      scanRows();
      queueHighlight();
    }).observe(document.body, { childList: true, subtree: true });

    // The trade site is a SPA; re-arm live alerts when the search changes.
    let lastSearch = info()?.canonical;
    setInterval(() => {
      const current = info()?.canonical;
      if (current !== lastSearch) {
        lastSearch = current;
        arm();
        loadSavedId();
        loadNinja();
        loadUrlStatIds();
        setTimeout(() => maybeEnforceInstantDropdown(), 300);
      }
    }, 300);

    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area === "local" && (changes.activeBuild || changes.folders)) {
        await loadActiveBuild();
        if (state.upgrade.baseFromBuild) {
          state.upgrade.base = null;
          state.upgrade.baseFromBuild = false;
        }
        document.querySelectorAll(".td-build").forEach((n) => n.remove());
        queueHighlight();
      }
      if (area === "local" && changes.searches) await loadSavedId();
      if (area === "local" && changes.searches && state.upgrade.weights.length) {
        await loadUpgradeBase();
        queueHighlight();
      }
      if (area !== "local" || !changes.settings) return;
      const wasInstant = Boolean(state.settings.forceInstantBuyout);
      await loadState();
      if (!isInPageDock(state.settings.panelPosition)) setDockOpen(false);
      if (state.settings.forceInstantBuyout && !wasInstant) {
        maybeEnforceInstantDropdown(true);
      } else if (!state.settings.forceInstantBuyout) {
        instantEnforcedKey = "";
      }
      state.ninjaKey = ""; // re-evaluate after the toggle changes
      loadNinja();
      queueHighlight();
    });
  }

  init();
})();
