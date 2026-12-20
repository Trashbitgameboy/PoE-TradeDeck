/*
 * Demo-only fake of the chrome.* extension APIs, so the real extension code
 * from src/ can run on a normal web page. Loaded by demo/index.html before any
 * extension script. The popup (iframe) uses the same object via parent.demoChrome.
 */
(() => {
  const now = Date.now();
  const data = {
    searches: [
      { id: "s1", name: "Mageblood 4 Flask", folder: "Chase", url: "https://www.pathofexile.com/trade/search/Settlers/Mb4F", game: "poe1", league: "Settlers", createdAt: now - 864e5 },
      { id: "s2", name: "Cheap 6-Link Body", folder: "Leveling", url: "https://www.pathofexile.com/trade/search/Settlers/6Lnk", game: "poe1", league: "Settlers", createdAt: now - 3e6 },
      { id: "s3", name: "Bow +3 Arrows", folder: "", url: "https://pathofexile2.com/trade/search/poe2/Standard/Bow3", game: "poe2", league: "Standard", createdAt: now - 6e5 }
    ],
    whispers: [
      { id: "w1", text: "@ExileGuy Hi, I would like to buy your Headhunter Leather Belt listed for 210 divine in Settlers", seller: "ExileGuy", item: "Headhunter Leather Belt", price: "210 × divine", game: "poe1", createdAt: now - 72e5 }
    ],
    blacklist: [{ account: "PriceFixer99", note: "Preis-Fixer", createdAt: now - 2e8 }],
    settings: { liveNotifications: true, liveSound: true, soundVolume: 0.4, blacklistMode: "hide", maxWhispers: 200, highlightMods: true, highlightTerms: ["Strength"], ninjaPrices: true, skin: "classic" }
  };

  // Sample poe.ninja snapshots (made-up numbers, same shape as background/ninja.js builds).
  const NINJA_SAMPLE = {
    poe1: {
      game: "poe1", league: "Settlers", fetchedAt: now, primary: "chaos", secondary: "divine",
      values: { chaos: 1, divine: 780, exalted: 12 },
      labels: { chaos: "c", divine: "div", exalted: "ex" },
      aliases: { "chaos orb": "chaos", "divine orb": "divine" },
      uniques: {
        headhunter: 190 * 780, mageblood: 170 * 780, "aegis aurora": 8 * 780,
        "kaom's heart": 3.5 * 780, "the taming": 50, "ashes of the stars": 20 * 780
      }
    },
    poe2: {
      game: "poe2", league: "Standard", fetchedAt: now, primary: "exalted", secondary: "divine",
      values: { exalted: 1, divine: 22, chaos: 1.9 },
      labels: { exalted: "ex", divine: "div", chaos: "c" },
      aliases: { "exalted orb": "exalted", "divine orb": "divine" },
      uniques: { "atziri's disdain": 3.2 * 22, "kaom's heart": 2 * 22, "the taming": 30, "ashes of the stars": 6 * 22 }
    }
  };

  const listeners = [];
  const messageListeners = [];
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  const demo = (window.demoChrome = {
    _data: data,
    _url: "https://www.pathofexile.com/trade/search/Settlers/XyZ42/live",
    _onTabCreate: () => {},
    _onNotify: () => {},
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
        }
      },
      onChanged: { addListener: (fn) => listeners.push(fn) }
    },
    runtime: {
      sendMessage: async (msg) => {
        if (msg?.type === "ninja-snapshot") {
          await new Promise((r) => setTimeout(r, 300)); // feels like a request
          return { ok: true, snapshot: NINJA_SAMPLE[msg.game] };
        }
        return demo._onNotify(msg);
      },
      getURL: (p) => p,
      onMessage: { addListener: (fn) => messageListeners.push(fn) }
    },
    tabs: {
      query: async () => [{ id: 1, url: demo._url, title: "Trade - Path of Exile" }],
      sendMessage: (_tabId, msg) =>
        new Promise((resolve) => {
          let answered = false;
          messageListeners.forEach((fn) =>
            fn(msg, { tab: { id: 1 } }, (res) => {
              answered = true;
              resolve(res);
            })
          );
          if (!answered) resolve(undefined);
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
