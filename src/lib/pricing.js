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
    if (v >= 1) return Math.round(v).toString();
    if (v >= 0.1) return v.toFixed(1).replace(/\.0$/, "");
    return v.toFixed(2).replace(/0$/, "").replace(/\.0$/, "");
  }

  function sortedUnits(snap) {
    const units = [snap?.primary, snap?.secondary].filter((u, i, a) => u && a.indexOf(u) === i && snap.values?.[u] > 0);
    return units.sort((a, b) => snap.values[b] - snap.values[a]); // biggest unit first
  }

  /** Smaller of primary/secondary (e.g. chaos in PoE 1 & PoE 2, or exalted when secondary is divine). */
  function baseUnit(snap) {
    const units = sortedUnits(snap);
    return units[units.length - 1] || snap?.primary || null;
  }

  /** Format a value (in snap.primary units) in a specific currency id. */
  function formatUnit(value, unit, snap) {
    if (value === null || value === undefined || !snap || !unit || !snap.values?.[unit]) return "";
    const amount = value / snap.values[unit];
    const label = snap.labels?.[unit] || unit;
    if (amount >= 10000) return `${(amount / 1000).toFixed(amount >= 100000 ? 0 : 1).replace(/\.0$/, "")}k ${label}`;
    return `${round(amount)} ${label}`;
  }

  /**
   * Shows a value (in primary units) in the bigger of primary/secondary when it
   * is worth at least one of those, otherwise in the smaller one.
   * PoE 1: chaos / divine -> "1.2 div" or "45 c".
   * PoE 2: divine / chaos -> "3.5 div" or "5.8 c".
   */
  function formatPrimary(value, snap) {
    if (value === null || value === undefined || !snap) return "";
    const units = sortedUnits(snap);
    const unit = units.find((u) => value >= snap.values[u]) || units[units.length - 1];
    return formatUnit(value, unit, snap);
  }

  /** Value in the smaller base currency (e.g. chaos), compact: "5.8 c", "1.6k c". */
  function formatBase(value, snap) {
    return formatUnit(value, baseUnit(snap), snap);
  }

  /** Rounded conversion target for a listing: { amountText, unit, label, name, icon } or null. */
  function conversionInfo(value, listedId, snap) {
    if (value === null || value === undefined || !snap) return null;
    const baseId = baseUnit(snap);
    const listedInBase = listedId === baseId;
    const listedInBig = listedId && !listedInBase && (listedId === snap.primary || listedId === snap.secondary);
    let unit;
    if (listedInBig) {
      unit = baseId;
    } else {
      const units = sortedUnits(snap);
      unit = units.find((u) => value >= snap.values[u]) || units[units.length - 1];
    }
    if (!unit || unit === listedId || !(snap.values?.[unit] > 0)) return null;
    const raw = value / snap.values[unit];
    const amountText =
      raw >= 10000 ? `${(raw / 1000).toFixed(raw >= 100000 ? 0 : 1).replace(/\.0$/, "")}k` : round(raw);
    return {
      unit,
      amountText,
      label: snap.labels?.[unit] || unit,
      name: snap.names?.[unit] || snap.labels?.[unit] || unit,
      icon: snap.icons?.[unit] || ""
    };
  }

  /** Value in all major currencies available in the snapshot, e.g. ["5 c", "70 ex", "0.2 div"]. */
  function formatAll(value, snap) {
    if (value === null || value === undefined || !snap) return [];
    const order = ["chaos", "exalted", "divine", snap.primary, snap.secondary];
    const seen = new Set();
    const out = [];
    for (const u of order) {
      if (!u || seen.has(u) || !(snap.values?.[u] > 0)) continue;
      seen.add(u);
      out.push(formatUnit(value, u, snap));
    }
    return out;
  }

  const uniqueValue = (name, snap, baseType = "") => {
    const n = (name || "").toLowerCase().trim();
    const b = (baseType || "").toLowerCase().trim();
    if (!n || !snap?.uniques) return null;
    if (b && snap.uniques[`${n} ${b}`] !== undefined) return snap.uniques[`${n} ${b}`];
    return snap.uniques[n] ?? null;
  };

  /** Relative difference listing vs. ninja: -0.12 = 12 % cheaper. */
  const deviation = (listing, ninja) => (listing && ninja ? (listing - ninja) / ninja : null);

  globalThis.TDPricing = {
    parsePrice,
    resolveCurrency,
    toPrimary,
    baseUnit,
    formatUnit,
    formatPrimary,
    formatBase,
    formatAll,
    conversionInfo,
    uniqueValue,
    deviation
  };
})();
