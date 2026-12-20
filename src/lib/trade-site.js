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
    itemName: ".itemName, .itemHeader .itemName",
    typeLine: ".typeLine, .itemHeader .typeLine",
    price: "[data-field='price'], .price",
    whisperButton: "button.whisper-btn, button[class*='whisper'], .btn.direct-btn"
  };

  // https://www.pathofexile.com/trade/search/Standard/AbC123/live
  // https://www.pathofexile.com/trade2/search/poe2/Standard/AbC123
  const URL_RE = /\/(trade2?)\/(search|exchange)\/(?:(poe2)\/)?([^/]+)(?:\/([^/?#]+))?(\/live)?/;

  function parseUrl(href) {
    let url;
    try {
      url = new URL(href);
    } catch {
      return null;
    }
    if (!/(^|\.)pathofexile\.com$/.test(url.hostname)) return null;
    const m = url.pathname.match(URL_RE);
    if (!m) return null;
    return {
      game: m[1] === "trade2" ? "poe2" : "poe1",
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

  const getPrice = (row) => text(row.querySelector(SELECTORS.price)).replace(/^(Price|Preis):?\s*/i, "");

  globalThis.TDSite = { SELECTORS, parseUrl, getSeller, getItem, getPrice };
})();
