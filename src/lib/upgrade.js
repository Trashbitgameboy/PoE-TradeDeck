/*
 * PoE TradeDeck – upgrade searches (weighted sums).
 * Path of Building's "Trade for these items" creates trade searches with a
 * "Weighted Sum" stat group: every stat has a weight (its DPS / defence value
 * for the build) and the group a minimum. TradeDeck reads those weights and
 * scores listings, Live hits and the equipped PoB item with them.
 *
 * Loaded as a classic script in the content script, the side panel and the
 * service worker, so it attaches to globalThis.
 */
(() => {
  const WEIGHT_TYPES = new Set(["weight", "weight2"]);

  /**
   * Weighted stat groups of a trade query ({query:{…}} or the bare query):
   * { groups: [{ type, min, filters: [{ id, weight }] }] } or null without any.
   */
  function extractWeights(q) {
    const query = q?.query || q;
    const groups = [];
    for (const g of Array.isArray(query?.stats) ? query.stats : []) {
      if (!g || g.disabled || !WEIGHT_TYPES.has(g.type)) continue;
      const filters = [];
      for (const f of Array.isArray(g.filters) ? g.filters : []) {
        const weight = Number(f?.value?.weight);
        if (!f?.id || f.disabled || !Number.isFinite(weight) || weight === 0) continue;
        filters.push({ id: String(f.id), weight });
      }
      if (!filters.length) continue;
      const min = Number(g.value?.min);
      groups.push({ type: g.type, min: Number.isFinite(min) ? min : null, filters });
    }
    return groups.length ? { groups } : null;
  }

  /** All weighted filters of all groups, same id merged (weights add up). */
  function flatWeights(weights) {
    const map = new Map();
    for (const g of weights?.groups || []) {
      for (const f of g.filters) map.set(f.id, (map.get(f.id) || 0) + f.weight);
    }
    return [...map].map(([id, weight]) => ({ id, weight }));
  }

  /**
   * The search state the trade site embeds in its page on load
   * (`…t({"tab":"search",…,"state":{…query…},…})`). Returns the query or null.
   */
  function queryFromScripts(doc = document) {
    for (const s of doc.querySelectorAll("script:not([src])")) {
      const src = s.textContent || "";
      const at = src.indexOf('"state":{');
      if (at < 0) continue;
      const json = balancedObject(src, at + '"state":'.length);
      if (!json) continue;
      try {
        const state = JSON.parse(json);
        if (state && typeof state === "object" && Array.isArray(state.stats)) return state;
      } catch {
        /* not the trade state */
      }
    }
    return null;
  }

  /** The JSON object starting at src[start] ("{…}"), respecting strings. */
  function balancedObject(src, start) {
    if (src[start] !== "{") return null;
    let depth = 0;
    let inStr = false;
    for (let i = start; i < src.length; i++) {
      const c = src[i];
      if (inStr) {
        if (c === "\\") i++;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return src.slice(start, i + 1);
    }
    return null;
  }

  // ---------- trade stat list (id -> text), cached for a day ----------
  const STATS_URL = {
    poe1: "https://www.pathofexile.com/api/trade/data/stats",
    poe2: "https://www.pathofexile.com/api/trade2/data/stats"
  };

  async function tradeStats(game) {
    const key = `tradeStats:${game}`;
    const cached = (await chrome.storage.local.get(key))[key];
    if (cached && Date.now() - cached.fetchedAt < 24 * 3600e3) return cached.data;
    const res = await fetch(STATS_URL[game], { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Trade-Stats HTTP ${res.status}`);
    const data = await res.json();
    await chrome.storage.local.set({ [key]: { fetchedAt: Date.now(), data } });
    return data;
  }

  /** { id: text } for the given stat ids. */
  function statTexts(statsJson, ids) {
    const want = new Set(ids);
    const out = {};
    for (const group of statsJson?.result || []) {
      for (const e of group.entries || []) {
        if (want.has(e.id)) out[e.id] = e.text;
      }
    }
    return out;
  }

  // ---------- scoring ----------
  /**
   * Weighted sum of an item.
   *  lines:   [{ norm, value, ids: [statId…] }] – the item's mod lines (normalised text,
   *           rolled value, stat ids the line is known to carry, if any)
   *  weights: [{ id, weight }]
   *  texts:   { id: normalised stat text } – for stats no line carries by id
   * Lines matching a weighted stat by id are used first; the remaining lines are
   * matched by text. For pseudo stats ("+# total maximum Life") a line showing
   * exactly that total is taken alone so the total is not counted twice.
   * Returns { score, parts: [{ id, value, weight }] }.
   */
  function scoreLines(lines, weights, texts, matchesStat) {
    const usable = lines.filter((l) => l && l.value !== null && Number.isFinite(l.value));
    const used = new Set();
    const values = new Map();
    for (const { id } of weights) {
      const byId = usable.filter((l) => l.ids?.includes(id));
      if (!byId.length) continue;
      byId.forEach((l) => used.add(l));
      values.set(id, byId.reduce((a, l) => a + l.value, 0));
    }
    for (const { id } of weights) {
      if (values.has(id)) continue;
      const norm = texts?.[id];
      if (!norm) continue;
      const free = usable.filter((l) => !used.has(l));
      const exact = free.filter((l) => l.norm === norm);
      const hits = id.startsWith("pseudo.") && exact.length ? exact.slice(0, 1) : free.filter((l) => matchesStat(l.norm, norm));
      if (hits.length) values.set(id, hits.reduce((a, l) => a + l.value, 0));
    }
    let score = 0;
    const parts = [];
    for (const { id, weight } of weights) {
      if (!values.has(id)) continue;
      const value = values.get(id);
      score += value * weight;
      parts.push({ id, value: round(value), weight });
    }
    return { score: round(score), parts };
  }

  /** Mod lines of a PoB item ({ implicits, explicits } with { text }) for scoreLines. */
  function pobItemLines(item, normalize, valueOf) {
    return [...(item?.implicits || []), ...(item?.explicits || [])].map((m) => ({
      norm: normalize(m.text),
      value: valueOf(m.text),
      ids: []
    }));
  }

  /** A trade query in the shape the search API takes: { query, sort }. */
  function asSearchBody(q) {
    if (!q || typeof q !== "object") return null;
    if (q.query && typeof q.query === "object") return { query: q.query, sort: q.sort || { price: "asc" } };
    return { query: q, sort: { price: "asc" } };
  }

  const round = (v) => Math.round(v * 100) / 100;

  /** "+12 %" / "−8 %" of a score against the current item's score, or "" if not comparable. */
  function deltaText(score, current) {
    if (!(current > 0) || !Number.isFinite(score)) return "";
    const pct = Math.round(((score - current) / current) * 100);
    return `${pct > 0 ? "+" : pct < 0 ? "−" : "±"}${Math.abs(pct)} %`;
  }

  /** Query with every weighted group's minimum set to `min` and results sorted by the first group. */
  function withMinimum(q, min) {
    const copy = structuredClone(q?.query ? q : { query: q });
    let first = -1;
    (copy.query.stats || []).forEach((g, i) => {
      if (!g || g.disabled || !WEIGHT_TYPES.has(g.type)) return;
      if (first < 0) first = i;
      g.value = { ...(g.value || {}), min };
    });
    copy.sort = first >= 0 ? { [`statgroup.${first}`]: "desc" } : copy.sort || { price: "asc" };
    return copy;
  }

  globalThis.TDUpgrade = {
    extractWeights,
    flatWeights,
    queryFromScripts,
    tradeStats,
    statTexts,
    scoreLines,
    pobItemLines,
    asSearchBody,
    deltaText,
    withMinimum,
    STATS_URL
  };
})();
