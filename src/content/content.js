/*
 * PoE TradeDeck – content script for pathofexile.com/trade and /trade2.
 * Features: seller blacklist on result rows, whisper capture, live-search alerts,
 * and a small "save search" button on the page.
 */
(() => {
  const {
    SELECTORS,
    parseUrl,
    getSeller,
    getItem,
    getPrice,
    normalizeStat,
    getSearchedStats,
    getModLines,
    getSearchName
  } = globalThis.TDSite;
  const Store = globalThis.TDStore;
  const Pricing = globalThis.TDPricing;

  const state = {
    blacklist: new Set(),
    settings: Store.DEFAULTS.settings,
    seenRows: new Set(),
    lastRow: null, // row whose whisper button was clicked most recently
    ninja: null, // poe.ninja snapshot for the current game + league
    ninjaKey: "",
    ninjaError: "",
    liveArmedFor: null // canonical URL of the live search whose first batch is done
  };

  // ---------- helpers ----------
  const info = () => parseUrl(location.href);

  async function loadState() {
    const [blacklist, settings] = await Promise.all([Store.get("blacklist"), Store.get("settings")]);
    state.blacklist = new Set(blacklist.map((b) => Store.normalize(b.account)));
    state.settings = settings;
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "td-toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add("td-toast--out"), 1800);
    setTimeout(() => el.remove(), 2300);
  }

  let audioCtx;
  function beep() {
    try {
      audioCtx = audioCtx || new AudioContext();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.setValueAtTime(1320, audioCtx.currentTime + 0.09);
      gain.gain.setValueAtTime(state.settings.soundVolume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch {
      /* audio blocked until the user interacts with the page */
    }
  }

  // ---------- result rows ----------
  function decorateRow(row) {
    const seller = getSeller(row);
    row.dataset.tdSeller = seller;

    if (seller && !row.querySelector(".td-block-btn")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "td-block-btn";
      btn.title = `${seller} auf die TradeDeck-Blacklist setzen`;
      btn.textContent = "✕";
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        await Store.addToBlacklist(seller);
        toast(`${seller} geblockt`);
      });
      const anchor = row.querySelector(SELECTORS.sellerLink) || row.querySelector(SELECTORS.sellerFallback);
      (anchor?.parentElement || row).appendChild(btn);
    }
    applyBlacklist(row);
  }

  function applyBlacklist(row) {
    const blocked = state.blacklist.has(Store.normalize(row.dataset.tdSeller));
    row.classList.toggle("td-blocked", blocked);
    row.classList.toggle("td-blocked--dim", blocked && state.settings.blacklistMode === "dim");
    return blocked;
  }

  function handleNewRow(row) {
    const id = row.dataset.id;
    if (!id || state.seenRows.has(id)) return;
    state.seenRows.add(id);
    decorateRow(row);

    const page = info();
    // Rows present when a search opens are not "new" – only alert for later arrivals.
    if (!page?.live || page.canonical !== state.liveArmedFor || row.classList.contains("td-blocked")) return;

    row.classList.add("td-live-hit");
    if (state.settings.liveSound) beep();
    if (state.settings.liveNotifications) {
      chrome.runtime.sendMessage({
        type: "live-hit",
        game: page.game,
        item: getItem(row) || "Neues Angebot",
        price: getPrice(row),
        seller: row.dataset.tdSeller
      });
    }
  }

  function scanRows() {
    document.querySelectorAll(SELECTORS.resultRow).forEach(handleNewRow);
  }

  // ---------- searched-mod highlighting ----------
  function setText(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function highlightRow(row, searched, terms) {
    const on = state.settings.highlightMods;
    const matched = new Set();

    for (const line of getModLines(row)) {
      const raw = line.textContent.replace(/\s+/g, " ").trim();
      const norm = normalizeStat(raw);
      const hit = on && searched.find((f) => norm === f || norm.includes(f));
      if (hit) matched.add(hit);
      const lower = raw.toLowerCase();
      const term = on && terms.some((t) => lower.includes(t));
      line.classList.toggle("td-mod-hit", Boolean(hit));
      line.classList.toggle("td-mod-term", Boolean(term) && !hit);
    }

    let badge = row.querySelector(":scope .td-mod-count");
    if (!on || !searched.length) {
      badge?.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "td-mod-count";
      const firstMod = getModLines(row)[0];
      (firstMod?.parentElement || row).prepend(badge);
    }
    setText(badge, `✓ ${matched.size}/${searched.length} gesuchte Mods`);
    badge.classList.toggle("td-mod-count--all", matched.size === searched.length);
    badge.classList.toggle("td-mod-count--none", matched.size === 0);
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

  function priceAll(rows) {
    const snap = state.ninja;
    const on = state.settings.ninjaPrices && snap;
    let cheapest = null;

    for (const row of rows) {
      const old = row.querySelector(".td-price");
      if (!on) {
        old?.remove();
        row.classList.remove("td-cheapest");
        continue;
      }
      const price = Pricing.parsePrice(getPrice(row));
      const value = Pricing.toPrimary(price, snap);
      row.dataset.tdValue = value ?? "";

      const parts = [];
      const listedIn = price && Pricing.resolveCurrency(price.currency, snap);
      // Converted value only for "odd" currencies (e.g. exalted in PoE 1, chaos in PoE 2).
      if (value !== null && listedIn !== snap.primary && listedIn !== snap.secondary) {
        parts.push(`≈ ${Pricing.formatPrimary(value, snap)}`);
      }

      const name = text(row.querySelector(SELECTORS.itemName));
      const ninjaValue = Pricing.uniqueValue(name, snap);
      let cls = "";
      if (ninjaValue !== null) {
        const dev = Pricing.deviation(value, ninjaValue);
        let devText = "";
        if (dev !== null) {
          const pct = Math.round(dev * 100);
          devText = ` · ${pct > 0 ? "+" : pct < 0 ? "−" : "±"}${Math.abs(pct)} %`;
          cls = dev <= -0.1 ? "td-price--good" : dev >= 0.25 ? "td-price--bad" : "td-price--fair";
        }
        parts.push(`Ninja ${Pricing.formatPrimary(ninjaValue, snap)}${devText}`);
      }

      if (!parts.length) {
        old?.remove();
      } else {
        const badge = priceBadge(row);
        setText(badge, parts.join("  ·  "));
        badge.className = `td-price ${cls}`.trim();
      }

      if (value !== null && !row.classList.contains("td-blocked") && (!cheapest || value < cheapest.value)) {
        cheapest = { row, value };
      }
    }

    for (const row of rows) {
      const isCheapest = cheapest?.row === row && rows.length > 1;
      row.classList.toggle("td-cheapest", isCheapest);
      let tag = row.querySelector(".td-cheapest-tag");
      if (isCheapest && !tag) {
        tag = document.createElement("div");
        tag.className = "td-cheapest-tag";
        tag.textContent = "◆ Günstigstes Angebot";
        row.prepend(tag);
      } else if (!isCheapest) {
        tag?.remove();
      }
    }
  }

  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");

  let highlightQueued = false;
  function queueHighlight() {
    if (highlightQueued) return;
    highlightQueued = true;
    requestAnimationFrame(() => {
      highlightQueued = false;
      const searched = getSearchedStats();
      const terms = (state.settings.highlightTerms || []).map((t) => t.trim().toLowerCase()).filter(Boolean);
      const rows = [...document.querySelectorAll(SELECTORS.resultRow)];
      rows.forEach((row) => highlightRow(row, searched, terms));
      priceAll(rows);
    });
  }

  // ---------- whisper capture ----------
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest?.(SELECTORS.whisperButton);
      if (btn) state.lastRow = btn.closest(".row[data-id]");
    },
    true
  );

  window.addEventListener("message", (e) => {
    if (e.source !== window || e.data?.source !== "poe-tradedeck" || e.data.type !== "whisper") return;
    const row = state.lastRow;
    const page = info();
    Store.addWhisper({
      text: e.data.text,
      seller: row ? getSeller(row) : e.data.text.match(/^@(\S+)/)?.[1] || "",
      item: row ? getItem(row) : "",
      price: row ? getPrice(row) : "",
      game: page?.game || "poe1",
      url: location.href
    });
    state.lastRow = null;
  });

  // ---------- floating "save search" button ----------
  /** Search-bar text first, then the page title. */
  const defaultSearchName = () => getSearchName() || document.title.replace(/\s*[-|–].*$/, "").trim();

  // The popup asks for the name so its save form can be pre-filled too.
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "get-search-name") sendResponse({ name: getSearchName() });
  });

  function ensureSaveButton() {
    const page = info();
    let btn = document.getElementById("td-save-btn");
    if (!page?.queryId) {
      btn?.remove();
      return;
    }
    if (btn) return;
    btn = document.createElement("button");
    btn.id = "td-save-btn";
    btn.type = "button";
    btn.textContent = "★ Suche speichern";
    btn.addEventListener("click", openSaveDialog);
    document.body.appendChild(btn);
  }

  // ---------- save dialog (editable name + folder before saving) ----------
  function closeSaveDialog() {
    document.getElementById("td-save-dialog")?.remove();
  }

  async function openSaveDialog() {
    const current = info();
    if (!current?.queryId) return;
    if (document.getElementById("td-save-dialog")) {
      document.getElementById("td-save-name").focus();
      return;
    }

    const folders = [...new Set((await Store.get("searches")).map((s) => s.folder).filter(Boolean))].sort();

    const box = document.createElement("form");
    box.id = "td-save-dialog";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Suche speichern");
    box.innerHTML = `
      <div class="td-dlg-head">Suche speichern</div>
      <label class="td-dlg-label" for="td-save-name">Name</label>
      <input id="td-save-name" class="td-dlg-input" maxlength="80" autocomplete="off" required />
      <label class="td-dlg-label" for="td-save-folder">Ordner <span>(optional)</span></label>
      <input id="td-save-folder" class="td-dlg-input" maxlength="40" autocomplete="off" list="td-save-folders" />
      <datalist id="td-save-folders"></datalist>
      <div class="td-dlg-actions">
        <button type="button" class="td-dlg-btn" data-act="cancel">Abbrechen</button>
        <button type="submit" class="td-dlg-btn td-dlg-btn--primary">Speichern</button>
      </div>`;

    const nameInput = box.querySelector("#td-save-name");
    nameInput.value = defaultSearchName() || current.queryId;
    box.querySelector("#td-save-folders").append(
      ...folders.map((f) => Object.assign(document.createElement("option"), { value: f }))
    );

    box.addEventListener("submit", async (e) => {
      e.preventDefault();
      const page = info();
      if (!page?.queryId) return closeSaveDialog();
      await Store.addSearch({
        name: nameInput.value.trim() || page.queryId,
        folder: box.querySelector("#td-save-folder").value.trim(),
        url: page.canonical,
        game: page.game,
        league: page.league
      });
      closeSaveDialog();
      toast("Suche gespeichert");
    });
    box.querySelector('[data-act="cancel"]').addEventListener("click", closeSaveDialog);
    box.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeSaveDialog();
      e.stopPropagation(); // keep the trade site's shortcuts out of our inputs
    });

    document.body.appendChild(box);
    nameInput.focus();
    nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
  }

  // ---------- boot ----------
  async function init() {
    await loadState();
    scanRows();
    ensureSaveButton();
    const arm = () => {
      const target = info()?.canonical ?? null;
      state.liveArmedFor = null;
      setTimeout(() => {
        if (info()?.canonical === target) state.liveArmedFor = target;
      }, 1500);
    };
    arm();

    queueHighlight();
    loadNinja();
    new MutationObserver(() => {
      scanRows();
      ensureSaveButton();
      queueHighlight();
    }).observe(document.body, { childList: true, subtree: true });

    // The trade site is a SPA; re-arm live alerts when the search changes.
    let lastSearch = info()?.canonical;
    setInterval(() => {
      const current = info()?.canonical;
      if (current !== lastSearch) {
        lastSearch = current;
        arm();
        loadNinja();
      }
    }, 300);

    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== "local" || !(changes.blacklist || changes.settings)) return;
      await loadState();
      document.querySelectorAll(SELECTORS.resultRow).forEach(applyBlacklist);
      if (changes.settings) {
        state.ninjaKey = ""; // re-evaluate after the toggle changes
        loadNinja();
      }
      queueHighlight();
    });
  }

  init();
})();
