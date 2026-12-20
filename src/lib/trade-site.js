/*
 * PoE TradeDeck – everything that knows about the trade site's DOM and URLs.
 * GGG changes the markup from time to time; when something breaks, this is
 * usually the only file that needs updating. Every lookup has fallbacks.
 */
(() => {
  const SELECTORS = {
    resultRow: ".resultset .row[data-id], .results .row[data-id]",
    resultContainer: ".resultset, .results",
    sellerLink: "a[href*='/account/view-profile/']",
    sellerFallback: ".profile-link, .character-name, [class*='seller']",
    itemName:
      ".item-popup__header-line:first-of-type, .itemName:not(.typeLine), .itemHeader .itemName:not(.typeLine), .itemName",
    typeLine: ".item-popup__header-line:nth-of-type(2), .typeLine, .itemHeader .typeLine",
    price: "[data-field='price'], .price",
    // Mod lines inside a result item.
    modLine:
      ".explicitMod, .implicitMod, .craftedMod, .fracturedMod, .enchantMod, .runeMod, .desecratedMod, .utilityMod, .item-popup__mod",
    // Item name chosen in the search bar ("Search Items...").
    searchSelected: ".search-bar .multiselect__single, .search-select .multiselect__single",
    searchInput: ".search-bar input, input.multiselect__input, input[placeholder*='Search Items' i]",
    // Dropdown search inputs (item search, stat filters, …) that understand a leading "~".
    fuzzyInput: "input.multiselect__input, .search-bar input, .filter-group input[type='text'], .filter-group input:not([type])",
    // Titles of the stat filters in the search form ("+# to maximum Life").
    statFilterTitle: ".filter-group .filter .filter-title, .stat-filter .filter-title"
  };

  // PoE 1: https://www.pathofexile.com/trade/search/Settlers/AbC123/live
  // PoE 2: https://pathofexile2.com/trade/search/poe2/Standard/AbC123
  //        (legacy: https://www.pathofexile.com/trade2/search/poe2/Standard/AbC123)
  // The "poe2/" realm segment is optional so either layout is recognised.
  const URL_RE = /\/(trade2?)\/(search|exchange)\/(?:(poe2)\/)?([^/]+)(?:\/([^/?#]+))?(\/live)?/;

  function parseUrl(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    const isPoe2Site = /(^|\.)pathofexile2\.com$/.test(url.hostname);
    const isPoe1Site = /(^|\.)pathofexile\.com$/.test(url.hostname);
    if (!isPoe1Site && !isPoe2Site) return null;
    const m = url.pathname.match(URL_RE);
    if (!m) return null;
    return {
      game: isPoe2Site || m[1] === "trade2" || m[3] ? "poe2" : "poe1",
      type: m[2], // search | exchange
      league: decodeURIComponent(m[4]),
      queryId: m[5] || null,
      live: Boolean(m[6]),
      // Canonical URL without the /live suffix, used for saving.
      canonical: `${url.origin}${url.pathname.replace(/\/live\/?$/, "")}`
    };
  }

  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

  function getSeller(row) {
    const link = row.querySelector(SELECTORS.sellerLink);
    if (link) {
      const fromHref = decodeURIComponent(link.getAttribute("href").split("/account/view-profile/")[1] || "")
        .split(/[/?#]/)[0];
      return fromHref || text(link);
    }
    return text(row.querySelector(SELECTORS.sellerFallback)).replace(/^IGN:\s*/i, "");
  }

  function getItem(row) {
    const name = text(row.querySelector(SELECTORS.itemName));
    const type = text(row.querySelector(SELECTORS.typeLine));
    return [name, type].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" ");
  }

  // Price box text. Currency icons count with their name (alt/title), TradeDeck's
  // own badges are left out; "Fee: …" lines are cut off later by the parser.
  function getPrice(row) {
    const el = row.querySelector(SELECTORS.price);
    if (!el) return "";
    const copy = el.cloneNode(true);
    copy.querySelectorAll("[class^='td-'], [class*=' td-']").forEach((n) => n.remove());
    // Line breaks and nested boxes separate words ("Chaos Orb" / "Fee: …").
    copy.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
    copy.querySelectorAll("*").forEach((n) => n.after(" "));
    copy.querySelectorAll("img").forEach((img) => {
      const label = img.getAttribute("alt") || img.getAttribute("title") || "";
      // only if the name is not written next to the icon anyway
      img.replaceWith(label && !copy.textContent.toLowerCase().includes(label.toLowerCase()) ? ` ${label} ` : " ");
    });
    return text(copy).replace(/^(?:exact|asking|fixed|genauer)?\s*(?:price|preis):?\s*/i, "");
  }

  // ---------- searched mods ----------
  const MOD_TYPES = /^(explicit|implicit|pseudo|crafted|fractured|enchant|rune|desecrated|sanctum|veiled|scourge)\s+/i;

  /** "+87 to maximum Life (Local)" -> "# to maximum life" so filters and mods compare equal. */
  function normalizeStat(raw) {
    return (raw || "")
      .replace(MOD_TYPES, "")
      .replace(/\((local|global|crafted|fractured|implicit|enchant|rune)\)/gi, "")
      .replace(/\(\s*[-+]?[\d.]+\s*[-–]\s*[-+]?[\d.]+\s*\)/g, "#") // value ranges "(10–15)"
      .replace(/[-+]?\d+(?:[.,]\d+)?/g, "#")
      .replace(/[+]/g, "")
      .replace(/#\s*%/g, "#%")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  /** Stat templates of the current search, normalised. Only titles with a "#" are stats. */
  function getSearchedStats(root = document) {
    const out = new Set();
    root.querySelectorAll(SELECTORS.statFilterTitle).forEach((el) => {
      if (el.closest(".row[data-id]")) return;
      const t = text(el);
      if (t.includes("#")) out.add(normalizeStat(t));
    });
    return [...out].filter(Boolean);
  }

  /** Name typed or picked in the trade site's search bar, or "" if empty. */
  function getSearchName(root = document) {
    const picked = text(root.querySelector(SELECTORS.searchSelected));
    if (picked) return picked;
    for (const input of root.querySelectorAll(SELECTORS.searchInput)) {
      // Strip the fuzzy-search "~" so it does not end up in saved names.
      const v = (input.value || "").replace(/^~/, "").replace(/\s+/g, " ").trim();
      if (v) return v;
    }
    return "";
  }

  const getModLines = (row) => [...row.querySelectorAll(SELECTORS.modLine)];

  globalThis.TDSite = {
    SELECTORS,
    parseUrl,
    getSeller,
    getItem,
    getPrice,
    normalizeStat,
    getSearchedStats,
    getModLines,
    getSearchName
  };
})();
