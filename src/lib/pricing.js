/*
 * PoE TradeDeck – price maths (pure functions, no DOM, no network).
 * Works on the compact "ninja snapshot" built by the service worker:
 *   {
 *     game, league, fetchedAt,
 *     primary: "chaos", secondary: "divine",       // currency ids from poe.ninja
 *     values:  { chaos: 1, divine: 777.1, ... },   // 1 unit of id, in primary units
 *     labels:  { divine: "div", chaos: "c", ... }, // short display names
 *     aliases: { "divine orb": "divine", ... },     // lower-case name -> id
 *     uniques: { "headhunter": 148000, ... }        // lower-case unique name -> primary units
 *   }
 */
(() => {
  // Common spellings on the trade site and in chat. poe.ninja names are added at runtime.
  const BUILTIN_ALIASES = {
    div: "divine",
    divine: "divine",
    "divine orb": "divine",
    "divine orbs": "divine",
    c: "chaos",
    chaos: "chaos",
    "chaos orb": "chaos",
    "chaos orbs": "chaos",
    ex: "exalted",
    exa: "exalted",
    exalted: "exalted",
    "exalted orb": "exalted",
    "exalted orbs": "exalted",
    alch: "alch",
    "orb of alchemy": "alch",
    annul: "annul",
    "orb of annulment": "annul",
    mirror: "mirror",
    "mirror of kalandra": "mirror"
  };

  /** "1,234.5" / "1.234,5" / "11925" / "1,5" -> number */
  function parseAmount(raw) {
    let s = String(raw).replace(/\s/g, "");
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ""); // only thousands separators: 11,925
    else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); // decimal comma: 1.234,5
    else s = s.replace(/,/g, ""); // decimal point: 1,234.5
    return parseFloat(s);
  }

  /**
   * "Exact Price: 1.5 × Divine Orb" -> { amount: 1.5, currency: "divine orb" }
   * Also "Asking Price: 11925× Chaos Orb Fee: 20,136 Item is in demand": everything
   * from "Fee"/"Gebühr"/"Item is" on belongs to other lines of the price box.
   */
  function parsePrice(text) {
    const t = (text || "")
      .replace(/^(?:exact|asking|fixed|genauer)?\s*(?:price|preis):?\s*/i, "")
      .replace(/\s+/g, " ")
      .replace(/\s*\b(?:fee|gebühr|item is|in demand)\b.*$/i, "")
      .trim();
    const m = t.match(/^~?\s*(?:b\/o|price)?\s*(\d[\d.,\s]*?)\s*[×x]?\s*([a-zäöüß].*)$/i);
    if (!m) return null;
    const amount = parseAmount(m[1]);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return { amount, currency: m[2].trim().toLowerCase() };
  }

  function resolveCurrency(name, snap) {
    name = String(name || "").replace(/^[×x]\s*/, "");
    const n = (name || "").toLowerCase().trim();
    if (!n) return null;
    if (snap?.values?.[n] !== undefined) return n;
    return snap?.aliases?.[n] || BUILTIN_ALIASES[n] || null;
  }

  /** Listing price in primary units (e.g. divines), or null if the currency is unknown. */
  function toPrimary(price, snap) {
    if (!price || !snap) return null;
    const id = resolveCurrency(price.currency, snap);
    const per = id && snap.values[id];
    return per ? price.amount * per : null;
  }

  function round(v) {
    if (v >= 100) return Math.round(v).toString();
    if (v >= 10) return v.toFixed(1).replace(/\.0$/, "");
    return v.toFixed(2).replace(/0$/, "").replace(/\.0$/, "");
  }

  /**
   * Shows a value (in primary units) in the bigger of primary/secondary when it
   * is worth at least one of those, otherwise in the smaller one.
   * PoE 1: primary chaos, secondary divine -> "1.2 div" or "45 c".
   * PoE 2: primary exalted, secondary divine -> "3.5 div" or "12 ex".
   */
  function formatPrimary(value, snap) {
    if (value === null || value === undefined || !snap) return "";
    const units = [snap.primary, snap.secondary].filter((u) => u && snap.values[u] > 0);
    units.sort((a, b) => snap.values[b] - snap.values[a]); // biggest unit first
    const unit = units.find((u) => value >= snap.values[u]) || units[units.length - 1];
    return `${round(value / snap.values[unit])} ${snap.labels[unit] || unit}`;
  }

  /** Value in the base currency (chaos for PoE 1, exalted for PoE 2), compact: "38 ex", "1.6k c". */
  function formatBase(value, snap) {
    if (value === null || value === undefined || !snap) return "";
    const label = snap.labels[snap.primary] || snap.primary;
    if (value >= 10000) return `${(value / 1000).toFixed(value >= 100000 ? 0 : 1).replace(/\.0$/, "")}k ${label}`;
    return `${round(value)} ${label}`;
  }

  const uniqueValue = (name, snap) => {
    const key = (name || "").toLowerCase().trim();
    return key && snap?.uniques ? snap.uniques[key] ?? null : null;
  };

  /** Relative difference listing vs. ninja: -0.12 = 12 % cheaper. */
  const deviation = (listing, ninja) => (listing && ninja ? (listing - ninja) / ninja : null);

  globalThis.TDPricing = { parsePrice, resolveCurrency, toPrimary, formatPrimary, formatBase, uniqueValue, deviation };
})();
