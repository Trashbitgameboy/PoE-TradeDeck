/*
 * PoE TradeDeck – share a folder (saved searches + linked build) as a text code.
 * A code comes from someone else, so reading it takes over only known fields with
 * limited sizes, and only links to the official trade site.
 */
(() => {
  const PREFIX = "TD1-";
  const MAX_CODE = 300_000;
  const MAX_JSON = 2_000_000;

  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

  const tradeLink = (url) => {
    if (typeof url !== "string" || url.length > 20_000 || !url.startsWith("https://")) return null;
    const page = globalThis.TDSite.parseUrl(url);
    return page ? { url, game: page.game, league: page.league } : null;
  };

  function cleanUpgrade(u) {
    if (!u || typeof u !== "object" || !u.query || typeof u.query !== "object") return null;
    const weights = list(u.weights, 200)
      .filter((w) => typeof w?.id === "string" && num(w.weight) !== null)
      .map((w) => ({ id: w.id.slice(0, 80), weight: w.weight }));
    if (!weights.length || JSON.stringify(u.query).length > 50_000) return null;
    return { query: u.query, weights, min: num(u.min) };
  }

  const cleanMods = (mods) =>
    list(mods, 30).map((m) => ({ text: str(m?.text, 300), tags: list(m?.tags, 10).map((t) => str(t, 40)) }));

  function cleanBuild(b) {
    if (!b || typeof b !== "object" || (b.game !== "poe1" && b.game !== "poe2")) return null;
    const stats = {};
    for (const [k, v] of Object.entries(b.stats || {}).slice(0, 400)) if (num(v) !== null) stats[k.slice(0, 60)] = v;
    const items = list(b.items, 40).map((it) => ({
      slot: str(it?.slot, 40),
      slotLabel: str(it?.slotLabel, 40),
      rarity: str(it?.rarity, 12),
      name: str(it?.name, 120),
      base: str(it?.base, 120),
      implicits: cleanMods(it?.implicits),
      explicits: cleanMods(it?.explicits),
      ...(it?.defences
        ? { defences: { armour: num(it.defences.armour) || 0, evasion: num(it.defences.evasion) || 0, es: num(it.defences.es) || 0 } }
        : {})
    }));
    if (!items.length) return null;
    const source = str(b.source, 200);
    return {
      source: /^https:\/\/(www\.)?(pobb\.in|pastebin\.com|poe\.ninja)\//i.test(source) ? source : "",
      game: b.game,
      title: str(b.title, 80) || "PoB-Build",
      level: num(b.level),
      ascendancy: str(b.ascendancy, 40),
      className: str(b.className, 40),
      stats,
      items,
      loadedAt: num(b.loadedAt) || Date.now()
    };
  }

  /** Validated { folder, asc, build, searches } from untrusted data. Throws if nothing usable is in it. */
  function clean(data) {
    const folder = str(data?.folder, 40).trim();
    if (!folder) throw new Error("Im Code steht kein Ordner.");
    const asc = data.asc && (data.asc.game === "poe1" || data.asc.game === "poe2") && typeof data.asc.id === "string"
      ? { game: data.asc.game, id: data.asc.id.slice(0, 60) }
      : null;
    const searches = list(data.searches, 200).flatMap((s) => {
      const link = tradeLink(s?.url);
      if (!link) return [];
      const upgrade = cleanUpgrade(s.upgrade);
      return [{ name: str(s.name, 80) || "Suche", ...link, priceLimit: str(s.priceLimit, 40), ...(upgrade ? { upgrade } : {}) }];
    });
    return { folder, asc, build: cleanBuild(data.build), searches };
  }

  const toBase64 = (bytes) => {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };

  async function encode(folder, meta, searches) {
    const data = clean({ folder, asc: meta?.asc, build: meta?.build, searches });
    const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("deflate"));
    return PREFIX + toBase64(new Uint8Array(await new Response(stream).arrayBuffer()));
  }

  async function decode(code) {
    const v = (code || "").replace(/\s+/g, "");
    if (!v.startsWith(PREFIX) || v.length > MAX_CODE) throw new Error("Das ist kein TradeDeck-Ordner-Code.");
    let json = "";
    try {
      const bin = atob(v.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/"));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        json += decoder.decode(value, { stream: true });
        if (json.length > MAX_JSON) throw new Error("zu groß");
      }
      return clean(JSON.parse(json + decoder.decode()));
    } catch (err) {
      if (/Ordner/.test(err.message)) throw err;
      throw new Error("Der Code ist unvollständig oder beschädigt.");
    }
  }

  globalThis.TDShare = { encode, decode, clean };
})();
