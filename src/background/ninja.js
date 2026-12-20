/*
 * PoE TradeDeck – poe.ninja client (runs in the service worker).
 * Docs: https://poe.ninja/docs/api
 * poe.ninja asks clients not to poll faster than a few minutes (PoE 1 data
 * refreshes ~15 min, PoE 2 ~hourly), so snapshots are cached in
 * chrome.storage.local and only refreshed after the TTL.
 */
const NINJA = "https://poe.ninja";
const SNAP_VERSION = 3;
const TTL = { poe1: 15 * 60e3, poe2: 60 * 60e3 };
const RETRY_TTL = 2 * 60e3;
const UNIQUE_TYPES = {
  poe1: ["UniqueWeapon", "UniqueArmour", "UniqueAccessory", "UniqueFlask", "UniqueJewel"],
  poe2: [
    "UniqueWeapons",
    "UniqueArmours",
    "UniqueAccessories",
    "UniqueFlasks",
    "UniqueCharms",
    "UniqueJewels",
    "UniqueSanctumRelics",
    "UniqueTablets"
  ]
};
const SHORT = { divine: "div", chaos: "c", exalted: "ex", mirror: "mirror" };

const inflight = new Map();

async function getJson(path) {
  const res = await fetch(`${NINJA}${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`poe.ninja ${res.status} für ${path}`);
  return res.json();
}

/** Trade-site league ("Settlers") -> poe.ninja league id. */
async function resolveLeague(game, league) {
  const leagues = await getJson(`/${game}/api/economy/leagues`);
  const want = league.toLowerCase();
  const hit =
    leagues.find((l) => l.id.toLowerCase() === want || l.name.toLowerCase() === want) ||
    leagues.find((l) => l.name.toLowerCase().startsWith(want) || want.startsWith(l.id.toLowerCase()));
  if (!hit) throw new Error(`Liga „${league}“ gibt es auf poe.ninja nicht`);
  return hit.id;
}

/** Picks the plain variant of a unique: no links, no variant, not corrupted. */
function addUnique(map, name, value, line) {
  if (!name || !(value > 0)) return;
  const key = name.toLowerCase();
  const plain = !line.links && !line.variant && !line.corrupted;
  const prev = map.get(key);
  if (!prev || (plain && !prev.plain) || (plain === prev.plain && value < prev.value)) {
    map.set(key, { value, plain });
  }
}

async function buildSnapshot(game, league) {
  const id = await resolveLeague(game, league);
  const q = (type) => `league=${encodeURIComponent(id)}&type=${type}`;

  const exchange = await getJson(`/${game}/api/economy/exchange/current/overview?${q("Currency")}`);
  const core = exchange.core || {};
  const primary = core.primary;
  const values = { [primary]: 1 };
  for (const line of exchange.lines || []) {
    if (line.id && line.primaryValue > 0) values[line.id] = line.primaryValue;
  }
  // core.rates: currency id -> how many of it one primary buys.
  for (const [cid, rate] of Object.entries(core.rates || {})) {
    if (!values[cid] && rate > 0) values[cid] = 1 / rate;
  }

  const labels = {};
  const names = {};
  const icons = {};
  const aliases = {};
  for (const item of [...(core.items || []), ...(exchange.items || [])]) {
    // PoE 2 items carry an id; PoE 1 items may only have detailsId ("divine-orb").
    const cid = item?.id || (item?.detailsId || "").replace(/-orb$/, "");
    if (!cid) continue;
    labels[cid] = labels[cid] || SHORT[cid] || item.name || cid;
    if (item.name) {
      names[cid] = names[cid] || item.name;
      aliases[item.name.toLowerCase()] = cid;
    }
    if (item.image && !icons[cid]) {
      icons[cid] = item.image.startsWith("http") ? item.image : `${NINJA}${item.image}`;
    }
  }
  for (const cid of Object.keys(values)) labels[cid] = labels[cid] || SHORT[cid] || cid;

  const uniques = new Map();
  const lists = await Promise.all(
    UNIQUE_TYPES[game].map((t) =>
      getJson(`/${game}/api/economy/stash/current/item/overview?${q(t)}`).catch(() => ({ lines: [] }))
    )
  );
  for (const list of lists) {
    for (const line of list.lines || []) {
      let v;
      if (game === "poe2") v = line.primaryValue;
      else if (primary === "divine" && line.divineValue) v = line.divineValue;
      else if (line.chaosValue && values.chaos) v = line.chaosValue * values.chaos;
      addUnique(uniques, line.name, v, line);
      if (line.baseType) addUnique(uniques, `${line.name} ${line.baseType}`, v, line);
    }
  }

  return {
    v: SNAP_VERSION,
    game,
    league,
    ninjaLeague: id,
    fetchedAt: Date.now(),
    uniquesEmpty: uniques.size === 0,
    primary,
    secondary: core.secondary || null,
    values,
    labels,
    names,
    icons,
    aliases,
    uniques: Object.fromEntries([...uniques].map(([k, v]) => [k, v.value]))
  };
}

/** Cached snapshot for game + league; fetches at most once per TTL. */
async function getNinjaSnapshot(game, league) {
  const key = `ninja:${game}:${league.toLowerCase()}`;
  const cached = (await chrome.storage.local.get(key))[key];
  const ttl = cached?.uniquesEmpty ? RETRY_TTL : TTL[game];
  if (cached && cached.v === SNAP_VERSION && Date.now() - cached.fetchedAt < ttl) return cached;

  if (!inflight.has(key)) {
    inflight.set(
      key,
      buildSnapshot(game, league)
        .then(async (snap) => {
          await chrome.storage.local.set({ [key]: snap });
          return snap;
        })
        .catch((err) => {
          // Keep serving stale data if poe.ninja is unreachable.
          if (cached) return { ...cached, stale: true };
          throw err;
        })
        .finally(() => inflight.delete(key))
    );
  }
  return inflight.get(key);
}
