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
      ".explicitMod, .implicitMod, .craftedMod, .fracturedMod, .enchantMod, .runeMod, .desecratedMod, .utilityMod, .scourgeMod, .crucibleMod, .veiledMod, .mutatedMod, .sanctumMod, .skillMod, .item-popup__mod, .item-popup__modifier, .item-popup__stat, [class*='item-popup__'][class*='mod'], [class*='item-popup__'][class*='stat'], [class*='item-popup__'][class*='explicit'], [class*='item-popup__'][class*='implicit'], [class*='item-popup__'][class*='fractured'], [class*='item-popup__'][class*='enchant'], [class*='item-popup__'][class*='rune'], [class*='item-popup__'][class*='desecrated']",
    // Item name chosen in the search bar ("Search Items...").
    searchSelected: ".search-bar .multiselect__single, .search-select .multiselect__single",
    searchInput: ".search-bar input, input.multiselect__input, input[placeholder*='Search Items' i]",
    // Dropdown search inputs (item search, stat filters, …) that understand a leading "~".
    fuzzyInput: "input.multiselect__input, .search-bar input, .filter-group input[type='text'], .filter-group input:not([type])",
    // Titles of the stat filters in the search form ("+# to maximum Life").
    statFilterTitle:
      ".filter-group-body .filter .filter-title, .filter-group .filter .filter-title, .stat-filter .filter-title",
    statFilterAddInput:
      "input[placeholder*='Add Stat' i], .search-advanced-pane.brown input.multiselect__input, .search-advanced-pane.brown input[type='text'], #stat-input",
    statFilterOption:
      ".search-advanced-pane.brown .multiselect__option:not(.multiselect__option--disabled), .filter-group .multiselect__option:not(.multiselect__option--disabled), #stat-drop button[data-p]",
    statFilterRemove:
      ".remove-btn, button.rm, button.btn-remove, button[title*='Remove' i], button[aria-label*='Remove' i], button[aria-label*='entfernen' i], .filter-remove",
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
  const MOD_TYPES =
    /^(explicit|implicit|pseudo|crafted|fractured|enchant|rune|desecrated|sanctum|veiled|scourge|crucible|mutated)(?:\s+|(?=[+#%0-9(]))/i;
  const MOD_BADGE_SEL =
    "i, .badge, [class*='badge'], .stat-type, .explicit, .implicit, .pseudo, .crafted, .fractured, .enchant, .rune, .desecrated, .sanctum, .veiled, .scourge, .crucible, .mutated, .skill";

  /** "+87 (80–99) to maximum Life (Local)" -> "# to maximum life" so filters and mods compare equal. */
  function normalizeStat(raw) {
    return (raw || "")
      .replace(MOD_TYPES, "")
      // Roll ranges directly after a rolled number ("91(80-99)", "35%(30-35)") belong to that number.
      .replace(/(\d%?)\s*\(\s*[-+]?[\d.,]+\s*[-–—]\s*[-+]?[\d.,]+\s*\)/g, "$1")
      // Standalone value ranges ("(10–15)%") -> "#%".
      .replace(/\(\s*[-+]?[\d.,]+\s*[-–—]\s*[-+]?[\d.,]+\s*\)/g, "#")
      // Non-numeric parenthetical qualifiers ("(Local)", "(Desecrated)", "(Shields)", ...).
      .replace(/\s*\([^()\d]+\)/g, "")
      .replace(/[-+]?\d+(?:[.,]\d+)?/g, "#")
      .replace(/[+]/g, "")
      .replace(/#\s*%/g, "#%")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  /** Compare a normalized item mod line against a normalized stat filter (incl. pseudo/total stats). */
  function matchesStat(modNorm, filterNorm) {
    if (!modNorm || !filterNorm) return false;
    if (modNorm === filterNorm || modNorm.includes(filterNorm)) return true;
    const stripped = filterNorm.replace(/\btotal\s+/g, "").replace(/\s+/g, " ").trim();
    if (stripped !== filterNorm) {
      if (modNorm === stripped || modNorm.includes(stripped)) return true;
      if (/\belemental resistances?\b/.test(stripped)) {
        return /\b(?:fire|cold|lightning|all elemental)(?:\s+and\s+(?:fire|cold|lightning))?\s+resistances?\b/.test(
          modNorm
        );
      }
      for (const elem of ["fire", "cold", "lightning"]) {
        if (new RegExp(`\\b${elem} resistances?\\b`).test(stripped)) {
          return new RegExp(`\\b(?:${elem}\\b.*\\bresistances?|all elemental resistances?)\\b`).test(modNorm);
        }
      }
      for (const attr of ["strength", "dexterity", "intelligence"]) {
        if (new RegExp(`\\bto ${attr}\\b`).test(stripped)) {
          return new RegExp(`\\bto (?:.*\\b${attr}\\b|all attributes)\\b`).test(modNorm);
        }
      }
      if (/\battack speed\b/.test(stripped) && /\battack(?: and cast)? speed\b/.test(modNorm)) return true;
      if (/\bcast speed\b/.test(stripped) && /\b(?:attack and )?cast speed\b/.test(modNorm)) return true;
      // "+# total maximum Life" -> "# maximum life" vs. the mod "# to maximum life"
      const loose = (s) => s.replace(/\bto\s+/g, "").replace(/\s+/g, " ").trim();
      if (loose(modNorm) === loose(stripped)) return true;
    }
    return false;
  }

  /** Rolled value of a mod line: "+98 (80–99) to maximum Life" -> 98, "Adds 12 to 24 …" -> 18. */
  function modLineValue(raw) {
    const nums = (raw || "")
      .replace(/\(\s*[-+]?[\d.,]+\s*[-–—]\s*[-+]?[\d.,]+\s*\)/g, " ")
      .match(/[-+]?\d+(?:\.\d+)?/g);
    if (!nums) return null;
    const vals = nums.map(Number).filter(Number.isFinite);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }

  function getFilterTitleText(el) {
    if (!el) return "";
    const copy = el.cloneNode(true);
    copy.querySelectorAll(MOD_BADGE_SEL).forEach((n) => n.remove());
    return text(copy) || text(el);
  }

  function isStatFilterTitle(el) {
    if (el.closest(".row[data-id], .filter-group-header, .search-advanced-pane.blue")) return false;
    const filterRow = el.closest(".filter, .stat-filter");
    const group = el.closest(".filter-group");
    if (filterRow?.classList.contains("disabled") || group?.classList.contains("disabled")) return false;
    const toggle = filterRow?.querySelector("input[type='checkbox']");
    if (toggle && !toggle.checked) return false;

    if (el.closest(".search-advanced-pane.brown, .stat-filter")) return true;
    if (group?.querySelector("input[placeholder*='Add Stat' i], #stat-input")) return true;
    if (el.querySelector(MOD_BADGE_SEL)) return true;
    return text(el).includes("#");
  }

  /** All active stat filters in the Stat Filters pane, normalised (numeric & non-numeric). */
  function getSearchedStats(root = document) {
    const out = new Set();
    root.querySelectorAll(SELECTORS.statFilterTitle).forEach((el) => {
      if (!isStatFilterTitle(el)) return;
      const norm = normalizeStat(getFilterTitleText(el));
      if (norm) out.add(norm);
    });
    return [...out];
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

  /** Raw mod text without TradeDeck's +/− buttons, tier/tag columns (.lc.l/.lc.r, P5/S2), or roll ranges (.d). */
  function getModText(line) {
    if (!line) return "";
    const target = line.querySelector(".lc.s, .s") || line;
    const copy = target.cloneNode(true);
    copy
      .querySelectorAll(
        "[class^='td-'], [class*=' td-'], .lc.l, .lc.r, .d, .tier, .mod-tier, .mod-tags, " + MOD_BADGE_SEL
      )
      .forEach((n) => n.remove());
    copy.querySelectorAll("span").forEach((sp) => {
      if (/^[PSFT]\d+$/i.test(text(sp))) sp.remove();
    });
    return text(copy).replace(/^(?:[PSFT]\d+\s*)+(?=[+#%0-9a-z])/i, "");
  }

  /** Remove a stat filter matching the given mod text from the trade form. */
  function removeStatFilter(modText, root = document) {
    const want = normalizeStat(modText);
    if (!want) return false;
    for (const titleEl of root.querySelectorAll(SELECTORS.statFilterTitle)) {
      if (!isStatFilterTitle(titleEl)) continue;
      const norm = normalizeStat(getFilterTitleText(titleEl));
      if (matchesStat(want, norm) || matchesStat(norm, want)) {
        const filterRow = titleEl.closest(".filter, .stat-filter") || titleEl.parentElement;
        let rm = filterRow?.querySelector(SELECTORS.statFilterRemove);
        if (!rm && filterRow) {
          const btns = [...filterRow.querySelectorAll("button")].filter(
            (b) => !b.classList.contains("toggle-btn") && !b.querySelector("input[type='checkbox']")
          );
          rm =
            btns.find((b) => /^[×✕x]$/i.test(text(b)) || /remove|delete|del/i.test(`${b.className} ${b.title}`)) ||
            btns[btns.length - 1];
        }
        if (rm) {
          rm.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
          rm.click();
          return true;
        }
      }
    }
    return false;
  }

  function findStatAddInput(root = document) {
    const all = [...root.querySelectorAll(SELECTORS.statFilterAddInput)].filter(
      (el) => !el.closest(".row[data-id], .search-advanced-pane.blue")
    );
    const visible = all.filter((el) => el.offsetParent !== null);
    const list = visible.length ? visible : all;
    // Prefer the last visible "+ Add Stat Filter" (the active AND group if one was added).
    return list.length ? list[list.length - 1] : null;
  }

  /** Add a stat filter matching the given mod text via the trade site's "+ Add Stat Filter" dropdown. */
  function addStatFilter(modText, root = document) {
    const words = normalizeStat(modText)
      .replace(/[#%+()–—-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!words) return false;
    const want = normalizeStat(modText);

    const run = (input) => {
      if (!input) return false;
      const box = input.closest(".multiselect, .stat-add, .filter-group");
      const trigger = box?.querySelector(".multiselect__tags, .multiselect__select") || box;
      trigger?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      input.focus();
      const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
      proto?.set?.call(input, `~${words}`);
      input.dataset.tdPrev = input.value;
      input.dispatchEvent(new Event("input", { bubbles: true }));

      let tries = 0;
      const pick = () => {
        const scoped = box
          ? [...box.querySelectorAll(".multiselect__option:not(.multiselect__option--disabled), #stat-drop button[data-p]")]
          : [];
        const pool = scoped.length ? scoped : [...root.querySelectorAll(SELECTORS.statFilterOption)];
        const opts = pool.filter((el) => el.offsetParent !== null && !el.closest(".row[data-id], .search-advanced-pane.blue"));
        if (!opts.length) {
          if (++tries < 12) setTimeout(pick, 60);
          return;
        }
        const exact = opts.find((el) => normalizeStat(getFilterTitleText(el)) === want);
        const partial = opts.find((el) => {
          const n = normalizeStat(getFilterTitleText(el));
          return n && (matchesStat(want, n) || matchesStat(n, want));
        });
        const chosen = exact || partial || opts[0];
        // Vue's vue-multiselect selects on mousedown; standard buttons / demo select on click.
        chosen.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        chosen.click();
      };
      setTimeout(pick, 80);
      return true;
    };

    const existing = findStatAddInput(root);
    if (existing && existing.offsetParent !== null) return run(existing);

    // Filters panel may be collapsed ("Show Filters"): expand it briefly first.
    const showBtn = [...root.querySelectorAll("button, a")].find((b) =>
      /^(show filters|filter anzeigen)$/i.test(text(b))
    );
    if (showBtn) {
      showBtn.click();
      setTimeout(() => run(findStatAddInput(root)), 120);
      return true;
    }
    return run(existing);
  }

  /** Buyout price limit set in the trade form ("≤ 50 c", "1–5 div", …), or "" if none. */
  function getSearchPriceFilter(root = document) {
    const shortCur = (raw) => {
      const s = (raw || "").toLowerCase();
      if (s.includes("divine")) return "div";
      if (s.includes("exalt")) return "ex";
      if (s.includes("chaos")) return "c";
      if (s.includes("mirror")) return "mirror";
      if (s.includes("alch")) return "alch";
      return raw ? raw.trim() : "";
    };
    for (const row of root.querySelectorAll(".filter, .filter-body")) {
      if (row.closest(".row[data-id]")) continue;
      const title = text(row.querySelector(".filter-title, .filter-title-clickable"));
      if (!/\b(buyout price|kaufpreis|price)\b/i.test(title)) continue;
      const min = row.querySelector("input[placeholder*='min' i]")?.value?.trim() || "";
      const max = row.querySelector("input[placeholder*='max' i]")?.value?.trim() || "";
      if (!min && !max) continue;
      const curRaw =
        text(row.querySelector(".multiselect__single")) ||
        row.querySelector("select")?.selectedOptions?.[0]?.textContent ||
        "";
      const cur = shortCur(curRaw);
      const range = min && max ? `${min}–${max}` : max ? `≤ ${max}` : `≥ ${min}`;
      return [range, cur].filter(Boolean).join(" ");
    }
    return "";
  }

  const PROP_LINE_RE =
    /^(?:item level|requires|evasion(?: rating)?|armour|energy shield|runic ward|ward|quality|sockets|physical damage|elemental damage|chaos damage|critical (?:strike |hit )?chance|attacks per second|weapon range|block chance|spirit|limited to|stack size|level|area level|waystone tier|unidentified|corrupted|mirrored|split|sanctified|boots|gloves|helmet|body armour|belt|ring|amulet|quiver|shield|focus|bow|crossbow|wand|staff|quarterstaff|mace|sceptre|spear|sword|axe|dagger|claw|flail|flask|charm|jewel|tablet|waystone)\b(?:\s*:|$)/i;

  function getModLines(row) {
    const matched = [...row.querySelectorAll(SELECTORS.modLine)];
    if (matched.length) {
      return matched.filter((el) => !matched.some((other) => other !== el && el.contains(other)));
    }
    // Structural fallback for PoE 2 BEM updates where mod class names differ:
    // scan leaf lines inside the middle item box, skipping headers, properties, footer and price pane.
    const body = row.querySelector(".item-popup, .itemBoxContent, .middle, .content") || row;
    const rawCandidates = [...body.querySelectorAll("div, li, p")].filter((el) => {
      if (
        el.closest(
          ".itemHeader, .item-popup__header, .right, .left, .price, .btns, .item-popup__footer, [class*='header'], [class*='footer'], [class*='price'], [class^='td-'], [class*=' td-']"
        )
      ) {
        return false;
      }
      if (el.querySelector("button:not(.td-mod-btn), a, input, select, img")) return false;
      if ([...el.querySelectorAll("div, li, p")].some((child) => text(child).length > 0)) return false;
      const t = getModText(el);
      if (!t || t.length < 4 || t.length > 220) return false;
      if (/^[PSFT]\d+$/i.test(t)) return false;
      if (PROP_LINE_RE.test(t)) return false;
      return true;
    });
    return rawCandidates.filter((el) => !rawCandidates.some((other) => other !== el && el.contains(other)));
  }

  /** Armour / evasion / energy shield shown on a listing ({ armour, evasion, es }, 0 if not shown). */
  function getDefences(row) {
    const out = { armour: 0, evasion: 0, es: 0 };
    for (const [key, field, label] of [
      ["armour", "ar", /^armour\s*:\s*(\d+)/i],
      ["evasion", "ev", /^evasion(?: rating)?\s*:\s*(\d+)/i],
      ["es", "es", /^energy shield\s*:\s*(\d+)/i]
    ]) {
      const tagged = row.querySelector(`[data-field='${field}']`);
      const fromTag = tagged && text(tagged).match(/\d+/);
      if (fromTag) {
        out[key] = Number(fromTag[0]);
        continue;
      }
      for (const el of row.querySelectorAll(".displayProperty, .itemProperty, [class*='item-popup__property'], .property")) {
        const m = text(el).match(label);
        if (m) {
          out[key] = Number(m[1]);
          break;
        }
      }
    }
    return out;
  }

  /** True when a result row is In-Person only (Direct Whisper, no Travel to Hideout / Instant Buyout). */
  function isNonInstantRow(row) {
    if (!row) return false;
    const btns = [...row.querySelectorAll("button, a")];
    if (!btns.length) return false;
    const hasInstant = btns.some((b) =>
      /\b(travel to hideout|versteck|secure item|instant buyout)\b/i.test(text(b))
    );
    if (hasInstant) return false;
    return btns.some(
      (b) =>
        b.classList.contains("whisper-btn") ||
        /\b(direct whisper|whisper|flüstern)\b/i.test(text(b))
    );
  }

  /** Switch the trade site's status dropdown to "Instant Buyout" (and re-run Search once if results are shown). */
  function enforceInstantBuyoutDropdown(root = document) {
    const EXACT_INSTANT = /^(instant buyout|instant buyout only|sofortkauf|nur sofortkauf)$/i;
    const OTHER_STATUS = /\b(instant buyout and in person|in person|online only|any|sofortkauf und persönlich|persönlich)\b/i;

    const multis = [...root.querySelectorAll(".multiselect")].filter(
      (ms) => !ms.closest(".row[data-id], .filter-group")
    );
    const target = multis.find((ms) => {
      const cur = text(ms.querySelector(".multiselect__single"));
      return cur && (EXACT_INSTANT.test(cur) || OTHER_STATUS.test(cur));
    });
    if (!target) return "none";

    const current = text(target.querySelector(".multiselect__single"));
    if (EXACT_INSTANT.test(current)) return "already";

    const trigger = target.querySelector(".multiselect__tags, .multiselect__select") || target;
    trigger.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    trigger.click();

    let tries = 0;
    const pick = () => {
      const opts = [...target.querySelectorAll(".multiselect__option:not(.multiselect__option--disabled)")];
      const opt = opts.find((o) => EXACT_INSTANT.test(text(o)));
      if (!opt) {
        if (++tries < 10) setTimeout(pick, 60);
        return;
      }
      opt.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      opt.click();

      // If results are already rendered, re-run the search once so the server returns only Instant Buyout items.
      if (root.querySelector(SELECTORS.resultRow)) {
        setTimeout(() => {
          const searchBtn =
            root.querySelector("button.search-btn") ||
            [...root.querySelectorAll("button")].find((b) => /^(search|suchen)$/i.test(text(b)) && b.offsetParent !== null);
          searchBtn?.click();
        }, 160);
      }
    };
    setTimeout(pick, 60);
    return "switching";
  }

  globalThis.TDSite = {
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
  };
})();
