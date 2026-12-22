/*
 * PoE TradeDeck – Path of Building import.
 * Turns a PoB link or export code into trade searches for the equipped items.
 *
 *   link/code --fetch--> export code --base64url+zlib--> XML --> items --> trade queries
 *
 * Runs in the popup (needs DOMParser). Network: only the paste site of the
 * link, plus the trade site's static stat list (cached for a day) when rares
 * have to be turned into stat filters.
 */
(() => {
  // ---------- 1. link -> export code ----------
  const LINK_PATTERNS = [
    // pobb.in/AbC123 -> pobb.in/AbC123/raw
    [/^https?:\/\/(?:www\.)?pobb\.in\/([\w-]+)\/?$/i, (id) => `https://pobb.in/${id}/raw`],
    // pastebin.com/AbC123 -> pastebin.com/raw/AbC123
    [/^https?:\/\/(?:www\.)?pastebin\.com\/(?:raw\/)?(\w+)\/?$/i, (id) => `https://pastebin.com/raw/${id}`],
    // poe.ninja/pob/AbC123 -> poe.ninja/pob/raw/AbC123
    [/^https?:\/\/(?:www\.)?poe\.ninja\/(?:poe2\/)?pob\/(?:raw\/)?([\w-]+)\/?$/i, (id) => `https://poe.ninja/pob/raw/${id}`]
  ];

  async function resolveCode(input, fetchText = (u) => fetch(u).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))) {
    const v = (input || "").trim();
    if (!v) throw new Error("Bitte einen PoB-Link oder Code einfügen.");
    for (const [re, raw] of LINK_PATTERNS) {
      const m = v.match(re);
      if (m) {
        try {
          return (await fetchText(raw(m[1]))).trim();
        } catch (err) {
          throw new Error(`Link konnte nicht geladen werden (${err.message}). Kopier zur Not den Code aus PoB und füge ihn direkt ein.`);
        }
      }
    }
    if (/^https?:\/\/(?:www\.)?maxroll\.gg\//i.test(v))
      throw new Error("Maxroll-Planer lassen sich nicht direkt auslesen. Im Planer „Export → Path of Building“ wählen und den Code hier einfügen.");
    if (/^https?:\/\/(?:www\.)?poe\.ninja\/(?:poe2\/)?builds\//i.test(v))
      throw new Error("poe.ninja-Charakterseiten lassen sich nicht direkt auslesen. Dort auf „Path of Building“ klicken und den Code (oder einen poe.ninja/pob-Link) hier einfügen.");
    if (/^https?:\/\//i.test(v)) throw new Error("Unbekannter Link. Unterstützt: pobb.in, pastebin.com, poe.ninja/pob – oder der PoB-Code direkt.");
    return v;
  }

  // ---------- 2. export code -> XML ----------
  async function decodeCode(code) {
    const b64 = code.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    let bytes;
    try {
      const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } catch {
      throw new Error("Das ist kein gültiger PoB-Code.");
    }
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      return await new Response(stream).text();
    } catch {
      throw new Error("Der PoB-Code ließ sich nicht entpacken.");
    }
  }

  // ---------- 3. XML -> build + equipped items ----------
  const SKIP_SLOTS = /^(weapon [12] swap|.*abyssal socket|jewel)/i;
  const SLOT_DE = {
    "Weapon 1": "Waffe",
    "Weapon 2": "Offhand",
    Helmet: "Helm",
    "Body Armour": "Rüstung",
    Gloves: "Handschuhe",
    Boots: "Stiefel",
    Amulet: "Amulett",
    "Ring 1": "Ring 1",
    "Ring 2": "Ring 2",
    "Ring 3": "Ring 3",
    Belt: "Gürtel",
    "Flask 1": "Flask 1",
    "Flask 2": "Flask 2",
    "Flask 3": "Flask 3",
    "Flask 4": "Flask 4",
    "Flask 5": "Flask 5",
    "Charm 1": "Charm 1",
    "Charm 2": "Charm 2",
    "Charm 3": "Charm 3"
  };

  const META =
    /^(unique id|item level|quality|sockets|levelreq|level|implicits|prefix|suffix|crafted|league|radius|limited to|requires|catalyst|cluster|variant|selected variant|has alt variant|item class|corrupted|mirrored|split|shaper item|elder item|crusader item|hunter item|redeemer item|warlord item|searing exarch item|eater of worlds item|synthesised item|fractured item|evasion|armour|energy shield|ward|spirit|rune|socketed|enchant|talisman tier|tier|.*basepercentile|armourbasepercentile)\b.*:/i;

  function parseItemText(raw) {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const rarityLine = lines.find((l) => /^rarity:/i.test(l));
    const rarity = (rarityLine ? rarityLine.split(":")[1] : "").trim().toUpperCase();
    const rest = lines.slice(rarityLine ? lines.indexOf(rarityLine) + 1 : 0);

    let name = "";
    let base = "";
    if (rarity === "UNIQUE" || rarity === "RARE" || rarity === "RELIC") {
      [name, base] = rest;
    } else {
      base = rest[0] || "";
    }

    const implicitIdx = rest.findIndex((l) => /^implicits:\s*\d+/i.test(l));
    const implicitCount = implicitIdx >= 0 ? parseInt(rest[implicitIdx].split(":")[1], 10) : 0;
    const clean = (l) => {
      const tags = [...l.matchAll(/\{([^}]*)\}/g)].map((m) => m[1].toLowerCase());
      return { text: l.replace(/\{[^}]*\}/g, "").trim(), tags };
    };

    const implicits = [];
    const explicits = [];
    if (implicitIdx >= 0) {
      rest.slice(implicitIdx + 1, implicitIdx + 1 + implicitCount).forEach((l) => implicits.push(clean(l)));
      rest
        .slice(implicitIdx + 1 + implicitCount)
        .filter((l) => !META.test(l) && !/^(corrupted|mirrored|split)$/i.test(l))
        .forEach((l) => explicits.push(clean(l)));
    }
    // Armour / Evasion / Energy Shield as PoB shows them on the item (incl. local mods).
    const prop = (label) => {
      const l = rest.find((x) => new RegExp(`^${label}: *\\d+`, "i").test(x));
      return l ? parseInt(l.split(":")[1], 10) : 0;
    };

    return {
      defences: { armour: prop("Armour"), evasion: prop("Evasion"), es: prop("Energy Shield") },
      rarity,
      name: name || base,
      base,
      implicits: implicits.filter((m) => m.text),
      explicits: explicits.filter((m) => m.text)
    };
  }

  function parseBuild(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("PoB-Daten sind beschädigt.");

    const build = doc.querySelector("Build");
    const level = build?.getAttribute("level") || "";
    const cls = build?.getAttribute("ascendClassName") || build?.getAttribute("className") || "";
    const target = build?.getAttribute("targetVersion") || "";
    // PoB for PoE 1 writes targetVersion "3_0"; PoB for PoE 2 a 0.x version.
    const game = /^0[_.]/.test(target) || doc.documentElement.nodeName.includes("2") ? "poe2" : "poe1";

    const itemsEl = doc.querySelector("Items");
    const byId = new Map();
    itemsEl?.querySelectorAll(":scope > Item").forEach((el) => byId.set(el.getAttribute("id"), parseItemText(el.textContent)));

    // Active item set (newer PoB) or the plain <Slot> list (older PoB).
    const activeSet = itemsEl?.getAttribute("activeItemSet");
    const setEl =
      (activeSet && itemsEl.querySelector(`:scope > ItemSet[id="${activeSet}"]`)) ||
      itemsEl?.querySelector(":scope > ItemSet") ||
      itemsEl;

    const items = [];
    setEl?.querySelectorAll(":scope > Slot").forEach((slot) => {
      const slotName = slot.getAttribute("name") || "";
      const item = byId.get(slot.getAttribute("itemId"));
      if (!item || slot.getAttribute("itemId") === "0" || SKIP_SLOTS.test(slotName)) return;
      items.push({ slot: slotName, slotLabel: SLOT_DE[slotName] || slotName, ...item });
    });

    // Numbers PoB calculated for the build (Life, EnergyShield, TotalEHP, FullDPS, …).
    const stats = {};
    build?.querySelectorAll(":scope > PlayerStat").forEach((ps) => {
      const v = Number(ps.getAttribute("value"));
      const k = ps.getAttribute("stat");
      if (k && Number.isFinite(v)) stats[k] = v;
    });

    const title = [cls, level && `Lv ${level}`].filter(Boolean).join(" ");
    return {
      game,
      title: title ? `PoB: ${title}` : "PoB-Build",
      ascendancy: build?.getAttribute("ascendClassName") || "",
      className: build?.getAttribute("className") || "",
      level: Number(level) || null,
      stats,
      items
    };
  }

  // ---------- 4. items -> trade queries ----------
  const STAT_TYPES = ["explicit", "implicit", "crafted", "fractured", "enchant", "rune"];

  /** Trade stat list -> { explicit: Map(normText -> id), implicit: ..., ... } */
  function indexStats(statsJson, normalize) {
    const idx = {};
    for (const group of statsJson?.result || []) {
      for (const e of group.entries || []) {
        const type = (e.type || group.id || "").toLowerCase();
        if (!STAT_TYPES.includes(type)) continue;
        (idx[type] ||= new Map()).set(normalize(e.text), e.id);
      }
    }
    return idx;
  }

  function modValue(text) {
    const nums = (text.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    if (!nums.length) return null;
    // "Adds 5 to 10 Fire Damage" is searched by its average on the trade site.
    const v = nums.length >= 2 && /\bto\b/i.test(text) ? (nums[0] + nums[1]) / 2 : nums[0];
    return v > 0 ? Math.floor(v * 0.8) : null;
  }

  function statFilters(item, statIndex, normalize) {
    const out = [];
    const add = (mod, fallbackType) => {
      const type = mod.tags.includes("crafted")
        ? "crafted"
        : mod.tags.includes("fractured")
          ? "fractured"
          : fallbackType;
      const norm = normalize(mod.text);
      const id = statIndex?.[type]?.get(norm) || statIndex?.explicit?.get(norm);
      if (!id || out.some((f) => f.id === id)) return;
      const min = modValue(mod.text);
      out.push({ id, ...(min !== null ? { value: { min } } : {}), disabled: false });
    };
    item.implicits.forEach((m) => add(m, "implicit"));
    item.explicits.forEach((m) => add(m, "explicit"));
    return out.slice(0, 8);
  }

  function buildQuery(item, statIndex, normalize) {
    const query = { status: { option: "online" }, stats: [{ type: "and", filters: [] }] };
    if (item.rarity === "UNIQUE" || item.rarity === "RELIC") {
      query.name = item.name;
      if (item.base) query.type = item.base;
    } else {
      // Magic item names carry prefix/suffix ("Seething … of Staunching"), so no base type for them.
      if (item.base && item.rarity !== "MAGIC") query.type = item.base;
      const filters = statFilters(item, statIndex, normalize);
      if (filters.length) {
        query.stats = [{ type: "count", value: { min: Math.max(1, Math.ceil(filters.length / 2)) }, filters }];
      }
    }
    return { query, sort: { price: "asc" } };
  }

  const TRADE_BASE = {
    poe1: (league) => `https://www.pathofexile.com/trade/search/${encodeURIComponent(league)}`,
    poe2: (league) => `https://pathofexile2.com/trade/search/poe2/${encodeURIComponent(league)}`
  };

  /** Fallback link with the query in "?q=<json>", used when the search API does not answer. */
  const tradeUrl = (game, league, q) => `${TRADE_BASE[game](league)}?q=${encodeURIComponent(JSON.stringify(q))}`;

  // ---------- 5. query -> search link of the trade site ----------
  // The trade site no longer reliably reads stat filters from "?q=". Sending the
  // query to its search API, as its own "Search" button does, returns an id for
  // a normal search link: all filters set, and "Live" works too.
  const SEARCH_API = {
    poe1: (league) => `https://www.pathofexile.com/api/trade/search/${encodeURIComponent(league)}`,
    poe2: (league) => `https://www.pathofexile.com/api/trade2/search/poe2/${encodeURIComponent(league)}`
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Seconds to wait so the next request stays inside every limit the server reported. */
  function rateLimitWait(headers) {
    const rules = (headers.get("x-rate-limit-ip") || "").split(",");
    const state = (headers.get("x-rate-limit-ip-state") || "").split(",");
    let wait = 0;
    rules.forEach((rule, i) => {
      // rule "max:period:penalty", state "hits:period:penaltyLeft"
      const [max, period] = rule.split(":").map(Number);
      const [hits, , penalty] = (state[i] || "").split(":").map(Number);
      if (penalty > 0) wait = Math.max(wait, penalty);
      else if (max && hits >= max - 1) wait = Math.max(wait, period);
    });
    return wait;
  }

  /**
   * Search link for a query. onWait(seconds) is called before pausing for the
   * site's rate limit. Throws if the site refuses; the caller falls back to tradeUrl.
   */
  async function searchUrl(game, league, q, onWait = () => {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(SEARCH_API[game](league), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(q)
      });
      if (res.status === 429) {
        const s = Number(res.headers.get("retry-after")) || rateLimitWait(res.headers) || 10;
        onWait(s);
        await sleep(s * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`Trade-Suche HTTP ${res.status}`);
      const { id } = await res.json();
      if (!id) throw new Error("Trade-Suche ohne Ergebnis-ID");
      const wait = rateLimitWait(res.headers);
      if (wait) {
        onWait(wait);
        await sleep(wait * 1000);
      }
      return `${TRADE_BASE[game](league)}/${id}`;
    }
    throw new Error("Trade-Seite bremst zu lange");
  }

  const STATS_URL = {
    poe1: "https://www.pathofexile.com/api/trade/data/stats",
    poe2: "https://www.pathofexile.com/api/trade2/data/stats"
  };

  globalThis.TDPob = {
    resolveCode,
    decodeCode,
    parseItemText,
    parseBuild,
    indexStats,
    buildQuery,
    tradeUrl,
    searchUrl,
    rateLimitWait,
    STATS_URL,
    needsStats: (items) => items.some((i) => i.rarity !== "UNIQUE" && i.rarity !== "RELIC")
  };
})();
