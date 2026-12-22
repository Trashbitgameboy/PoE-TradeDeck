/*
 * Demo-only fake of the chrome.* extension APIs, so the real extension code
 * from src/ can run on a normal web page. Loaded by demo/index.html before any
 * extension script. The popup (iframe) uses the same object via parent.demoChrome.
 */
(() => {
  const now = Date.now();
  const data = {
    searches: [
      { id: "s1", name: "Mageblood 4 Flask", priceLimit: "≤ 160 div", folder: "Chase", url: "https://www.pathofexile.com/trade/search/Settlers/Mb4F", game: "poe1", league: "Settlers", createdAt: now - 864e5 },
      { id: "s2", name: "Cheap 6-Link Body", priceLimit: "≤ 40 c", folder: "Leveling", url: "https://www.pathofexile.com/trade/search/Settlers/6Lnk", game: "poe1", league: "Settlers", createdAt: now - 3e6 },
      { id: "s3", name: "Bow +3 Arrows", priceLimit: "≤ 5 div", folder: "", url: "https://pathofexile2.com/trade/search/poe2/Standard/Bow3", game: "poe2", league: "Standard", createdAt: now - 6e5 }
    ],
    // "PoE 2 Monk" carries a linked build (sample numbers) and is the active one.
    activeBuild: "PoE 2 Monk",
    folders: [{ name: "Chase", asc: { game: "poe1", id: "Deadeye" } }, { name: "Leveling", asc: { game: "poe1", id: "Juggernaut" } }, { name: "PoE 2 Monk", asc: { game: "poe2", id: "Invoker" }, build: {
      source: "https://pobb.in/Beispiel-Invoker", game: "poe2", title: "PoB: Invoker Lv 92", level: 92, ascendancy: "Invoker", className: "Monk",
      stats: { Life: 3480, "Spec:LifeInc": 96, EnergyShield: 1210, "Spec:EnergyShieldInc": 140, FireResist: 75, FireResistOverCap: 12, ColdResist: 75, ColdResistOverCap: 0,
        LightningResist: 68, ChaosResist: 9, TotalEHP: 38900, FullDPS: 864000, Armour: 2400, "Spec:ArmourInc": 20, PhysicalDamageReduction: 22, Evasion: 1800, MeleeEvadeChance: 31 },
      loadedAt: Date.now() - 36e5,
      items: [
        { slot: "Helmet", slotLabel: "Helm", rarity: "RARE", name: "Grim Visor", base: "Fierce Greathelm", defences: { armour: 420, evasion: 0, es: 0 },
          implicits: [], explicits: [{ text: "+142 to maximum Life", tags: [] }, { text: "+31% to Fire Resistance", tags: [] }, { text: "+18% to Lightning Resistance", tags: [] }, { text: "61% increased Armour", tags: [] }] },
        { slot: "Weapon 1", slotLabel: "Waffe", rarity: "RARE", name: "Storm Fletch", base: "Gemini Bow",
          implicits: [], explicits: [{ text: "Adds 14 to 26 Physical Damage", tags: [] }, { text: "9% increased Attack Speed", tags: [] }, { text: "+1 to Level of all Projectile Skills", tags: [] }] },
        { slot: "Ring 1", slotLabel: "Ring 1", rarity: "RARE", name: "Doom Loop", base: "Ruby Ring",
          implicits: [{ text: "+25% to Fire Resistance", tags: [] }], explicits: [{ text: "+58 to maximum Life", tags: [] }, { text: "+22% to Cold Resistance", tags: [] }] },
        { slot: "Gloves", slotLabel: "Handschuhe", rarity: "RARE", name: "Rapture Grip", base: "Riveted Gloves",
          implicits: [], explicits: [{ text: "+71 to maximum Life", tags: [] }, { text: "+29% to Lightning Resistance", tags: [] }, { text: "8% increased Attack Speed", tags: [] }] }
      ] }, shop: { Helmet: { budget: 1, cur: "div" }, "Ring 1": { budget: 30, cur: "ex", done: true } } }],
    priceHistory: { s3: [{ day: "2026-12-15", v: 0.4, cur: "divine", label: "8 c" }, { day: "2026-12-22", v: 0.22, cur: "divine", label: "5 c" }] },
    liveHits: [
      { id: "lh1", rowId: "demo-2", tabId: 1, item: "Blood Price Fierce Greathelm", price: "4 × chaos", seller: "BargainBetty", game: "poe2", url: "https://pathofexile2.com/trade/search/poe2/Standard/Qw7Rt/live", stats: { "#% increased armour": 95, "# to maximum life": 210 }, ninja: { price: "5 c", pct: -21, cls: "good" }, time: now - 120e3 },
      { id: "lh3", rowId: "demo-3", tabId: 1, item: "Blood Price Runemastered Fierce Greathelm", price: "20 × chaos", seller: "RuneTrader", game: "poe2", url: "https://pathofexile2.com/trade/search/poe2/Standard/Qw7Rt/live", stats: { "#% increased armour": 99, "# to maximum life": 205 }, time: now - 240e3 },
      { id: "lh4", rowId: "demo-4", tabId: 1, item: "Blood Price Fierce Greathelm", price: "80 × exalted", seller: "Jackk#7916", game: "poe2", url: "https://pathofexile2.com/trade/search/poe2/Standard/Qw7Rt/live", stats: { "#% increased armour": 88, "# to maximum life": 190 }, time: now - 300e3 },
      { id: "lh2", rowId: "demo-1", tabId: 1, item: "Mageblood Heavy Belt", price: "155 × divine", seller: "ExileGuy", game: "poe1", url: "https://www.pathofexile.com/trade/search/Settlers/XyZ42/live", stats: { "# to dexterity": 30 }, ninja: { price: "170 div", pct: -9, cls: "fair" }, time: now - 420e3 }
    ],
    settings: { liveNotifications: true, liveSound: true, soundVolume: 0.4, highlightMods: true, ninjaPrices: true, fuzzySearch: true, skin: "classic" }
  };

  // Sample poe.ninja snapshots (made-up numbers, same shape as background/ninja.js builds).
  const NINJA_SAMPLE = {
    poe1: {
      game: "poe1", league: "Settlers", fetchedAt: now, primary: "chaos", secondary: "divine",
      values: { chaos: 1, divine: 780, exalted: 12 },
      labels: { chaos: "c", divine: "div", exalted: "ex" },
      names: { chaos: "Chaos Orb", divine: "Divine Orb", exalted: "Exalted Orb" },
      icons: {
        chaos: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyrerollrare.webp",
        divine: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencymodvalues.webp",
        exalted: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyaddmodtorare.webp"
      },
      aliases: { "chaos orb": "chaos", "divine orb": "divine" },
      uniques: {
        headhunter: 190 * 780, mageblood: 170 * 780, "aegis aurora": 8 * 780,
        "kaom's heart": 3.5 * 780, "the taming": 50, "ashes of the stars": 20 * 780
      }
    },
    poe2: {
      game: "poe2", league: "Conquerors of Wraeclast", fetchedAt: now, primary: "divine", secondary: "chaos",
      values: { divine: 1, chaos: 1 / 22.34, exalted: 1 / 306.3 },
      labels: { divine: "div", chaos: "c", exalted: "ex" },
      names: { chaos: "Chaos Orb", divine: "Divine Orb", exalted: "Exalted Orb" },
      icons: {
        chaos: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyrerollrare.webp",
        divine: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencymodvalues.webp",
        exalted: "https://assets.poe.ninja/poe2/items/stackablecurrency/currencyaddmodtorare.webp"
      },
      aliases: { "exalted orb": "exalted", "divine orb": "divine", "chaos orb": "chaos" },
      uniques: {
        "blood price": 0.2276,
        "blood price fierce greathelm": 0.2276,
        "blood price runemastered fierce greathelm": 0.6826,
        "atziri's disdain": 3.2,
        "kaom's heart": 2,
        "the taming": 0.45,
        "ashes of the stars": 6
      }
    }
  };

  // Sample Path of Building export (Deadeye) and a slice of the trade stat list.
  const POB_SAMPLE = "eNqFVNtu4jAQfa6_YhSp2gfUBUKgFEErLi1F6hXa7uPKmwxgkdg0dmjRav99x053CRe1yosvZ2bOORlP--I9iWGFqRZKdrzq94oHKEMVCTnreM9PVydN7-KctR-4md9Pe5mI7c05O2q7NcS4wrjjnQUeGJ7O0Lz8S1X7SanCmGt9xxPseGMuZ5h6wHWIMupvLgbII1yjBwkXcqLCBZphqrIlsfFsobKrZFcjg4kGHhqxQrueoPkA5Xcgonw_5qkw6xY8340eny_ZNVWYZ9Jgym6QhGAKPYwNe5biNUMYDVpQ5f4v5nLcWEUtaAbMrcb42oKgwkbJMhahMJqwrFTzwSgi_C6SjELEFFkpaNqziUlRzsyc9oHdD_Cd6hIbVqo39oP8xrE97CvycoxaaMNliFZQ2bLZluYXpI2740s2UCqBF6EVCSPT4WFHVS0Mom1VDfaY8dhl8Cssd5skDU_s1ytIPt2SXGGls0OSq479lUixyL5Uax5U9TtM-dRg9KfknznAjZjNjaSG-lp7bVf7kMdo3RYRsqc3dfKkJEbQU8robcn1nX9X9TekuYx2WWpWqxyDkGGKXFPGW7XCBKWByRIxYqXT5r4PtXqud86V_lpKsN-hA9uW3zTcLzOdb0jJ2zbxoFmk1ad4EfLYWbBAW9tW7EaRhrw7m3V4mK-1Aw14wmfIKCd0jeHhQsM01w88iiiTkoTqpikVPUy6XiB92x2O-myCaOb23w3ESkh0VsAVvesFqCnR4pkM7f12HzWo4VOMspA0dBNFr5IMC8ljOmQjaY37f7Le50JP_uOVQ6ZxQjgZ_UC-VNINgymPNbqBcNSexMqAdCPGvnYPBMWPXGx5D3GNcYIFjH8A43prA6kdgORUoLpBBZ-gYPLGl5_XzP0s5KsfAA1jcqvArJJjcuvIFzdF3fCkSV7eHeV_Ad6b3Vs=";
  const STATS_SAMPLE = {
    result: [
      {
        id: "explicit",
        entries: [
          ["+# to maximum Life", "stat_3299347043"], ["+#% to Fire Resistance", "stat_3372524247"],
          ["+#% to Cold Resistance", "stat_4220027924"], ["+#% to Lightning Resistance", "stat_1671376347"],
          ["+#% to Chaos Resistance", "stat_2923486259"], ["#% increased Movement Speed", "stat_2250533757"],
          ["+# to Strength", "stat_4080418644"], ["+# to Dexterity", "stat_3261801346"],
          ["Adds # to # Physical Damage to Attacks", "stat_3032590688"], ["+# to Accuracy Rating", "stat_803737631"]
        ].map(([text, id]) => ({ id: `explicit.${id}`, text, type: "explicit" }))
      },
      {
        id: "pseudo",
        entries: [
          ["+# total maximum Life", "pseudo_total_life"], ["+#% total to Fire Resistance", "pseudo_total_fire_resistance"]
        ].map(([text, id]) => ({ id: `pseudo.${id}`, text, type: "pseudo" }))
      },
      {
        id: "implicit",
        entries: [
          ["+# to maximum Life", "stat_3299347043"], ["+#% to Fire and Cold Resistances", "stat_2915988346"]
        ].map(([text, id]) => ({ id: `implicit.${id}`, text, type: "implicit" }))
      },
      {
        id: "crafted",
        entries: [["+#% to Lightning Resistance", "stat_1671376347"]].map(([text, id]) => ({ id: `crafted.${id}`, text, type: "crafted" }))
      }
    ]
  };

  // Made-up GitHub release, newer than the demo's version, so the update notice shows.
  const RELEASE_SAMPLE = {
    tag_name: "v0.6.7",
    name: "PoE TradeDeck v0.6.7",
    html_url: "https://github.com/Trashbitgameboy/PoE-TradeDeck/releases/tag/v0.6.7",
    published_at: new Date(now - 2 * 3600e3).toISOString(),
    body: "### Hinzugefügt\n- (Beispiel) Windows-Updater ohne Python (PowerShell)\n- (Beispiel) GitHub-Rate-Limit-Fallback & automatisches Neuladen offener Trade-Tabs\n\n### Behoben\n- (Beispiel) Button „↻ Verbindung prüfen“ für den Update-Helfer",
    assets: [{ name: "poe-tradedeck-0.6.7.zip", browser_download_url: "https://github.com/Trashbitgameboy/PoE-TradeDeck/releases/download/v0.6.7/poe-tradedeck-0.6.7.zip" }]
  };

  const listeners = [];
  const messageListeners = [];
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const demo = (window.demoChrome = {
    // fetch() for the popup: pobb.in links return the sample build, the trade stat list a small slice.
    _fetch: async (url) => {
      const u = String(url);
      await new Promise((r) => setTimeout(r, 250));
      if (/pobb\.in|pastebin|poe\.ninja\/pob/.test(u)) return new Response(POB_SAMPLE);
      if (/api\/trade2?\/data\/stats/.test(u)) return new Response(JSON.stringify(STATS_SAMPLE));
      if (/api\.github\.com\/repos\/.+\/releases\/latest/.test(u)) return new Response(JSON.stringify(RELEASE_SAMPLE));
      return new Response("not found", { status: 404 });
    },
    _data: data,
    _url: "https://www.pathofexile.com/trade/search/Settlers/XyZ42/live",
    _onTabCreate: () => {},
    _onNotify: () => {},
    _collapsePanel: () => document.body.classList.add("panel-collapsed"),
    _openPanel: () => document.body.classList.remove("panel-collapsed"),
    _closeDialog: () => document.getElementById("demo-window")?.remove(),
    storage: {
      local: {
        async get(key) {
          if (key === null) return clone(data);
          const keys = Array.isArray(key) ? key : [key];
          return Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, clone(data[k])]));
        },
        async set(obj) {
          const changes = {};
          for (const [k, v] of Object.entries(obj)) {
            changes[k] = { oldValue: clone(data[k]), newValue: clone(v) };
            data[k] = clone(v);
          }
          listeners.slice().forEach((fn) => {
            try {
              fn(changes, "local");
            } catch {
              /* listener from a reloaded popup frame */
            }
          });
        },
        async remove(key) {
          (Array.isArray(key) ? key : [key]).forEach((k) => delete data[k]);
        },
        async clear() {
          Object.keys(data).forEach((k) => delete data[k]);
        }
      },
      onChanged: { addListener: (fn) => listeners.push(fn) }
    },
    runtime: {
      sendMessage: async (msg) => {
        if (msg?.type === "stop-all-live") {
          await demo.storage.local.set({ activeLive: {} });
          return { ok: true };
        }
        if (msg?.type === "toggle-live" && msg.searchId) {
          const map = { ...(data.activeLive || {}) };
          let active;
          if (Number.isInteger(map[msg.searchId])) {
            delete map[msg.searchId];
            active = false;
          } else {
            if (Object.keys(map).length >= 50) {
              return {
                ok: true,
                limit: true,
                error: "Maximal 50 Live-Suchen gleichzeitig möglich. Bitte zuerst eine aktive Live-Suche beenden."
              };
            }
            map[msg.searchId] = 99;
            active = true;
          }
          await demo.storage.local.set({ activeLive: map });
          return { ok: true, active };
        }
        if (msg?.type === "detach-panel") {
          document.body.classList.remove("panel-collapsed");
          document.body.dataset.dock = "window";
          return { ok: true };
        }
        if (msg?.type === "open-side-panel") {
          document.body.classList.toggle("panel-collapsed");
          if (msg.panelPosition) document.body.dataset.dock = msg.panelPosition;
          return { ok: true };
        }
        if (msg?.type === "ninja-snapshot") {
          await new Promise((r) => setTimeout(r, 300)); // feels like a request
          return { ok: true, snapshot: NINJA_SAMPLE[msg.game] };
        }
        if (msg?.type === "live-hit") {
          // Same storage path as the service worker, incl. the Tracker pin logic.
          const { type: _t, notify: _n, sound: _s, ...hit } = msg;
          if (window.TDStore) window.TDStore.addLiveHit({ ...hit, tabId: 1 });
          else demo.storage.local.set({ liveHits: [{ id: `lh-${Date.now()}`, tabId: 1, time: Date.now(), ...msg }, ...(data.liveHits || [])].slice(0, 50) });
        }
        if (msg?.type === "live-hit-stats" && window.TDStore) {
          window.TDStore.setLiveHitStats(msg.rowId, msg.search, msg.stats, msg.wscore);
        }
        if (msg?.type === "trade-stat-texts") {
          // Same answer as the service worker: texts of the asked stat ids.
          const want = new Set(msg.ids || []);
          const texts = {};
          STATS_SAMPLE.result.forEach((g) => g.entries.forEach((e) => want.has(e.id) && (texts[e.id] = e.text)));
          return { ok: true, texts };
        }
        return demo._onNotify(msg);
      },
      id: "abcdefghijklmnopabcdefghijklmnop",
      getURL: (p) => p,
      getManifest: () => ({ version: window.DEMO_VERSION || "0.3.0" }),
      // Demo: the update helper answers like the real script would.
      sendNativeMessage: async (_host, msg) => {
        await new Promise((r) => setTimeout(r, msg?.cmd === "update" ? 1600 : 150));
        if (msg?.cmd === "ping") return { ok: true, version: "1.0", method: "git", dir: "~/PoE-TradeDeck" };
        if (msg?.cmd === "update")
          return { ok: true, log: ["3 Dateien geändert (Beispiel)", "Fast-forward 6e40c02..9f3a1b2 (Beispiel)"] };
        return { ok: false, error: "unbekannter Befehl" };
      },
      // Demo: "reload the extension" = reload the side panel frame.
      reload: () => {
        const t = Object.assign(document.createElement("div"), { className: "td-toast", textContent: "↻ Erweiterung neu geladen" });
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 2500);
        document.getElementById("popup")?.contentWindow.location.reload();
      },
      onMessage: { addListener: (fn) => messageListeners.push(fn) }
    },
    sidePanel: {
      open: async () => {},
      setPanelBehavior: async () => {}
    },
    windows: {
      getCurrent: async () => ({ id: 1 }),
      // Demo: a popup window becomes a framed overlay on the page.
      create: async ({ url, width = 600, height = 680 }) => {
        demo._closeDialog();
        const wrap = Object.assign(document.createElement("div"), { id: "demo-window" });
        wrap.style.cssText = "position:fixed;inset:0;z-index:100002;display:grid;place-items:center;background:#0008";
        const frame = Object.assign(document.createElement("iframe"), { src: url, title: "TradeDeck-Fenster" });
        frame.style.cssText = `width:min(${width}px,96vw);height:min(${height}px,92vh);border:1px solid #6b4a26;background:#0a0908;box-shadow:0 20px 60px #000`;
        wrap.onclick = (e) => e.target === wrap && demo._closeDialog();
        wrap.append(frame);
        document.body.append(wrap);
        return { id: 2 };
      }
    },
    action: { setPopup: async () => {} },
    tabs: {
      query: async () => [{ id: 1, url: demo._url, title: "Trade - Path of Exile" }],
      // Like Chrome: a listener that returns true answers later via sendResponse.
      sendMessage: (_tabId, msg) =>
        new Promise((resolve) => {
          let answered = false;
          let pending = false;
          messageListeners.forEach((fn) => {
            const keepOpen = fn(msg, { tab: { id: 1 } }, (res) => {
              answered = true;
              resolve(res);
            });
            if (keepOpen === true) pending = true;
          });
          if (!answered && !pending) resolve(undefined);
        }),
      create: async ({ url }) => demo._onTabCreate(url)
    }
  });

  window.chrome = demo;

  // The demo page is sandboxed: no prompt/confirm/alert, maybe no clipboard.
  window.prompt = (_msg, def) => def ?? "";
  window.confirm = () => true;
  if (!navigator.clipboard) {
    try {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } });
    } catch {
      /* ignore */
    }
  }
})();
