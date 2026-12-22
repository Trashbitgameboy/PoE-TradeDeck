/*
 * PoE TradeDeck – build comparison for folders with a linked build.
 *
 * A folder can carry a build (PoB code / pobb.in / pastebin / poe.ninja/pob link).
 * When that folder is active, the trade page compares every listing with the item
 * the build wears in the same slot:
 *
 *  - EHP: estimated from the listing's and the worn item's defensive mods (life, ES,
 *    resistances) against the build's own numbers from the PoB export
 *    (Life, EnergyShield, resistances, "Spec:LifeInc", TotalEHP, …).
 *  - DPS: only a tendency (▲/▼) from common offensive mods. The exact DPS change
 *    needs PoB's own calculation; with PoB's "Trade for these items" weights the
 *    existing upgrade score (lib/upgrade.js) is used instead and is exact.
 *
 * Pure functions, no DOM, no network. Loaded as a classic script (globalThis.TDBuild)
 * in the content script, the side panel and the folder window.
 */
(() => {
  // ---------- build numbers from PoB's <PlayerStat> list ----------
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const first = (stats, names) => {
    for (const n of names) {
      const v = num(stats?.[n]);
      if (v !== null) return v;
    }
    return null;
  };

  /** Compact summary of a build's PlayerStats (all values may be null). */
  function summary(stats) {
    const s = stats || {};
    const res = {};
    for (const el of ["Fire", "Cold", "Lightning", "Chaos"]) {
      const v = first(s, [`${el}Resist`]);
      const over = first(s, [`${el}ResistOverCap`]);
      res[el.toLowerCase()] = v === null ? null : { value: v, over: over ?? 0 };
    }
    return {
      // PoB writes FullDPS 0 when no skill is ticked for "Full DPS": take the next number then.
      dps: ["FullDPS", "CombinedDPS", "TotalDPS", "TotalDotDPS", "AverageDamage"].map((n) => num(s[n])).find((v) => v > 0) ?? null,
      ehp: first(s, ["TotalEHP"]),
      life: first(s, ["Life"]),
      lifeInc: first(s, ["Spec:LifeInc"]),
      es: first(s, ["EnergyShield"]),
      esInc: first(s, ["Spec:EnergyShieldInc"]),
      armour: first(s, ["Armour"]),
      armourInc: first(s, ["Spec:ArmourInc"]),
      physReduction: first(s, ["PhysicalDamageReduction"]),
      evasion: first(s, ["Evasion"]),
      evasionInc: first(s, ["Spec:EvasionInc"]),
      evadeChance: first(s, ["MeleeEvadeChance", "EvadeChance"]),
      res
    };
  }

  /** 1240000 -> "1.24M", 45210 -> "45.2k". */
  function short(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "–";
    const a = Math.abs(v);
    if (a >= 1e9) return `${(v / 1e9).toFixed(2).replace(/\.?0+$/, "")}B`;
    if (a >= 1e6) return `${(v / 1e6).toFixed(2).replace(/\.?0+$/, "")}M`;
    if (a >= 1e3) return `${(v / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
    return String(Math.round(v));
  }

  // ---------- slot of a listing ----------
  // Base types the general words below miss or get wrong ("Ring Mail" is no ring).
  // Full names, checked first; taken from Path of Building's base item lists.
  const irregular = (names) => new RegExp(`\\b(${names})\\b`, "i");
  const RINGS = ["Ring 1", "Ring 2", "Ring 3"];
  const IRREGULAR_RULES = [
    [
      irregular(
        "ring mail|pelt mantle|chestplate|platemail|vestments|primal markings|garment|full (wyrm|dragon|wyvern)scale"
      ),
      ["Body Armour"]
    ],
    [
      // weapons
      irregular(
        "ring flail|crown mace|mail breaker|plate piercer|hatchet|tomahawk|chest splitter|woodsplitter|labrys|fleshripper|" +
          "nailed fist|awl|cat's paw|tiger's paw|hellion's paw|blinder|gouger|gut ripper|throat stabber|shadow fangs|malign fangs|void fangs|" +
          "knife|glass shank|poignard|trisula|ambusher|sai|skean|dirk|cinquedea|" +
          "rock breaker|tenderizer|gavel|pernach|warpick|battle pick|strife pick|mallet|morning star|steelhead|piledriver|meatgrinder|" +
          "blunt force condenser|crushing force magnifier|impact force propagator|aberrant sledge|" +
          "grinning fetish|sekhem|gnarled branch|lathi|rotwood oar|" +
          "baselard|grappler|tiger hook|pecoraro|kopis|messer|machete|claymore|montante|khanda|flamberge|" +
          "goat's horn|faun's horn|demon's horn|runic fork|trarthan cannon|conscripted instrument|trap"
      ),
      ["Weapon 1"]
    ],
    [irregular("spiked bundle|golden flame|glacial fortress|venerable defender"), ["Weapon 2"]],
    [irregular("runic crest|golden wreath|ancient visor"), ["Helmet"]],
    [irregular("runic gages|tethering bands|manchettes|fists of stone"), ["Gloves"]],
    [irregular("treads|sollerets|caligae|cuisses"), ["Boots"]],
    [irregular("golden obi"), ["Belt"]],
    [irregular("golden hoop|abyssal signet"), RINGS],
    [irregular("veridical chain"), ["Amulet"]]
  ];

  // Order matters: "Leather Belt" is a belt, "Ringmail" a body armour, "Lion Pelt" a helmet.
  const SLOT_RULES = [
    [/\bring\b/i, ["Ring 1", "Ring 2", "Ring 3"]],
    [/\b(amulet|talisman|choker|pendant|torc)\b/i, ["Amulet"]],
    [/\b(belt|sash|vise|girdle)\b/i, ["Belt"]],
    [/\b(boots|greaves|slippers|shoes|sandals|sabatons|leggings)\b/i, ["Boots"]],
    [/\b(gloves|gauntlets|mitts|bracers|wraps|grips|handwraps|cuffs)\b/i, ["Gloves"]],
    [
      /\b(helmet|helm|greathelm|cap|hood|mask|crown|circlet|burgonet|bascinet|sallet|coif|tricorne|pelt|visage|cage|hat|veil|cowl|tiara|diadem|casque|armet)\b/i,
      ["Helmet"]
    ],
    [/\b(shield|buckler|quiver|focus|targe)\b/i, ["Weapon 2"]],
    [
      // no leading \b: "Shortbow", "Broadsword", "Greataxe"
      /(bow|sword|blade|sabre|falchion|scimitar|cutlass|estoc|gladius|rapier|foil|axe|cleaver|chopper|mace|hammer|maul|club|staff|quarterstaff|wand|sceptre|dagger|kris|stiletto|claw|crossbow|spear|flail|lance|trident|glaive|halberd|poleaxe|bardiche|scythe|pike|sickle|rod|totem)\b/i,
      ["Weapon 1"]
    ],
    [
      /\b(armour|plate|vest|robe|garb|coat|jerkin|brigandine|doublet|chainmail|ringmail|hauberk|raiment|regalia|silks|tunic|lamellar|mantle|cuirass|vestment|jacket|gown|leather|cloak|wrap|mail|carapace|jacket)\b/i,
      ["Body Armour"]
    ]
  ];

  /** Slots a listing could go into, from its base type (and the build's own bases). game: "poe1" | "poe2". */
  function slotsFor(typeLine, buildItems = [], game = "") {
    const t = (typeLine || "").trim();
    if (!t) return [];
    const same = buildItems.filter((it) => it.base && t.toLowerCase().endsWith(it.base.toLowerCase())).map((it) => it.slot);
    if (same.length) {
      // A ring base also fits the other ring slot.
      return /^ring /i.test(same[0]) ? ["Ring 1", "Ring 2", "Ring 3"] : same;
    }
    // Talismans are amulets in PoE 1, but weapons in PoE 2.
    if (game === "poe2" && /\btalisman\b/i.test(t)) return ["Weapon 1"];
    for (const [re, slots] of [...IRREGULAR_RULES, ...SLOT_RULES]) if (re.test(t)) return slots;
    return [];
  }

  // ---------- mod lines -> defensive / offensive numbers ----------
  /** Value of a PoB mod: rolled number, or the {range:x} point of a "(a-b)" range. */
  function pobModValue(mod, valueOf) {
    const v = valueOf(mod.text);
    if (v !== null && Number.isFinite(v)) return v;
    const m = mod.text.match(/\(\s*([-+]?[\d.]+)\s*[-–]\s*([-+]?[\d.]+)\s*\)/);
    if (!m) return null;
    const tag = (mod.tags || []).find((t) => t.startsWith("range:"));
    const r = tag ? Number(tag.slice(6)) : 0.5;
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a + (b - a) * (Number.isFinite(r) ? r : 0.5);
  }

  /** Lines ({ norm, value }) of a build item. */
  function itemLines(item, normalize, valueOf) {
    return [...(item?.implicits || []), ...(item?.explicits || [])].map((m) => ({
      norm: normalize(m.text),
      value: pobModValue(m, valueOf)
    }));
  }

  const ELEMENTS = ["fire", "cold", "lightning"];

  /** Life / ES / resistance contributions of mod lines. */
  function defence(lines) {
    const d = { life: 0, lifeInc: 0, es: 0, esInc: 0, res: { fire: 0, cold: 0, lightning: 0, chaos: 0 } };
    for (const l of lines) {
      const v = l?.value;
      if (v === null || v === undefined || !Number.isFinite(v)) continue;
      const n = l.norm || "";
      if (/^# to maximum life$/.test(n)) d.life += v;
      else if (/^#% increased maximum life$/.test(n)) d.lifeInc += v;
      else if (/^# to maximum energy shield$/.test(n)) d.es += v;
      else if (/^#% increased maximum energy shield$/.test(n)) d.esInc += v;
      else if (/^#% to all resistances$/.test(n)) {
        for (const e of [...ELEMENTS, "chaos"]) d.res[e] += v;
      } else if (/^#% to all elemental resistances$/.test(n)) {
        for (const e of ELEMENTS) d.res[e] += v;
      } else {
        const one = n.match(/^#% to (fire|cold|lightning|chaos) resistance$/);
        const two = n.match(/^#% to (fire|cold|lightning) and (fire|cold|lightning) resistances$/);
        if (one) d.res[one[1]] += v;
        else if (two) {
          d.res[two[1]] += v;
          d.res[two[2]] += v;
        }
      }
    }
    return d;
  }

  // Rough value of common offensive mods (per point). Only used for a ▲/▼ tendency.
  const OFFENCE = [
    [/^# to level of all .*(gems|skills)$/, 8],
    [/^#% increased (attack|cast) speed$/, 1],
    [/^#% increased critical (strike|hit) chance/, 0.4],
    [/^#% to critical (strike multiplier|damage bonus)/, 0.6],
    [/^adds # to # .*damage/, 0.15],
    [/^#% increased .*damage$/, 0.4],
    [/^gain #% of .*damage as extra/, 1.5],
    [/^#% increased (projectile speed|area of effect)$/, 0.1],
    [/^# to (strength|dexterity|intelligence)$/, 0.05]
  ];

  function offence(lines) {
    let score = 0;
    for (const l of lines) {
      const v = l?.value;
      if (v === null || v === undefined || !Number.isFinite(v)) continue;
      const n = l.norm || "";
      if (/taken|of enemies|enemies|minions? deal/.test(n)) continue;
      const rule = OFFENCE.find(([re]) => re.test(n));
      if (rule) score += v * rule[1];
    }
    return score;
  }

  // ---------- armour and evasion ----------
  // Calibrated on the build's own numbers from PoB: the current reduction / evade chance
  // tells the constant of the formula x / (x + c), the new total is put into it.
  // Without that number a typical constant is used. Rough by design.
  const curve = (total, chance, fallback) =>
    total > 0 && chance > 0 && chance < 100 ? (total * (100 - chance)) / chance : fallback;

  /** Change of the character's armour / evasion total when the item's value changes by delta. */
  function newTotal(total, inc, delta) {
    return Math.max(0, total + delta * (1 + (inc ?? 0) / 100));
  }

  // ---------- comparison ----------
  /**
   * EHP factor when the worn item's lines are swapped for the listing's lines.
   * Life/ES: flat values scaled by the build's "increased" total, "% increased" on the
   * base pool. Resistances: damage taken (1 − res) per element, capped (the build's
   * current value plus over-cap decides how much a loss hurts). The four damage types
   * count equally. Returns { factor, parts } or null without build numbers.
   */
  function ehpChange(sum, worn, cand, wornProps = null, candProps = null) {
    if (!sum || !(sum.life > 0 || sum.es > 0)) return null;
    const parts = [];
    const warnings = [];
    // Item properties (armour pieces): their energy shield already contains the local mods.
    const props = wornProps && candProps;
    if (props && (wornProps.es || candProps.es)) {
      worn = { ...worn, es: wornProps.es || 0, esInc: 0 };
      cand = { ...cand, es: candProps.es || 0, esInc: 0 };
    }
    const pool = (sum.life || 0) + (sum.es || 0);
    const lifeInc = sum.lifeInc ?? 100;
    const esInc = sum.esInc ?? 100;
    const lifeBase = (sum.life || 0) / (1 + lifeInc / 100);
    const esBase = (sum.es || 0) / (1 + esInc / 100);
    const dLife = (cand.life - worn.life) * (1 + lifeInc / 100) + lifeBase * ((cand.lifeInc - worn.lifeInc) / 100);
    const dEs =
      sum.es > 0 || (props && cand.es > worn.es)
        ? (cand.es - worn.es) * (1 + esInc / 100) + esBase * ((cand.esInc - worn.esInc) / 100)
        : 0;
    if (Math.round(dLife)) parts.push(`Leben ${dLife > 0 ? "+" : "−"}${Math.abs(Math.round(dLife))}`);
    if (Math.round(dEs)) parts.push(`ES ${dEs > 0 ? "+" : "−"}${Math.abs(Math.round(dEs))}`);
    const poolFactor = pool > 0 ? Math.max(0.01, (pool + dLife + dEs) / pool) : 1;

    let resSum = 0;
    let count = 0;
    for (const e of [...ELEMENTS, "chaos"]) {
      const cur = sum.res?.[e];
      if (!cur) continue;
      const delta = cand.res[e] - worn.res[e];
      const capped = cur.over > 0 || (e !== "chaos" && cur.value >= 75);
      const cap = capped ? cur.value : 75;
      const raw = cur.value + Math.max(0, cur.over || 0);
      const now = Math.min(cap, cur.value);
      const next = Math.min(cap, raw + delta);
      const taken = (r) => Math.max(0.01, 1 - r / 100);
      resSum += taken(now) / taken(next);
      count++;
      if (capped && now - next >= 0.5) warnings.push(`${RES_DE[e]} ${Math.round(next)} %`);
      if (Math.round(next - now)) parts.push(`${RES_DE[e]} ${next - now > 0 ? "+" : "−"}${Math.abs(Math.round(next - now))} %`);
      else if (delta && capped) parts.push(`${RES_DE[e]} ${delta > 0 ? "+" : "−"}${Math.abs(Math.round(delta))} % (Overcap)`);
    }
    // Armour counts like a fifth damage type (physical).
    const dArmour = props ? (candProps.armour || 0) - (wornProps.armour || 0) : 0;
    if (sum.armour !== null && sum.armour !== undefined) {
      const c = curve(sum.armour, sum.physReduction, 5000);
      const taken = (a) => 1 - Math.min(0.9, a / (a + c));
      resSum += taken(sum.armour) / taken(newTotal(sum.armour, sum.armourInc, dArmour));
      count++;
    }
    const resFactor = count ? resSum / count : 1;
    // Evasion only helps against part of the hits: weighted half.
    const dEvasion = props ? (candProps.evasion || 0) - (wornProps.evasion || 0) : 0;
    let evadeFactor = 1;
    if (sum.evasion > 0 && dEvasion) {
      const c = curve(sum.evasion, sum.evadeChance, 5000);
      const hit = (v) => 1 - 0.5 * Math.min(0.95, v / (v + c));
      evadeFactor = hit(sum.evasion) / hit(newTotal(sum.evasion, sum.evasionInc, dEvasion));
    }
    if (Math.round(dArmour) && sum.armour !== null) parts.push(`Rüstungswert ${dArmour > 0 ? "+" : "−"}${Math.abs(Math.round(dArmour))}`);
    if (Math.round(dEvasion) && sum.evasion > 0) parts.push(`Ausweichen ${dEvasion > 0 ? "+" : "−"}${Math.abs(Math.round(dEvasion))}`);
    return { factor: poolFactor * resFactor * evadeFactor, parts, warnings };
  }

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
    Belt: "Gürtel"
  };

  const RES_DE = { fire: "Feuer-Res", cold: "Kälte-Res", lightning: "Blitz-Res", chaos: "Chaos-Res" };

  /**
   * Compares a listing (its mod lines) with the build's item(s) in the matching slot.
   * Returns { slot, label, ehp: { pct, value, parts } | null, dps: { trend, delta } } or null.
   * For several possible slots (rings) the one where the listing helps most is used.
   */
  function compare(build, listingLines, typeLine, normalize, valueOf, listingProps = null) {
    const items = build?.items || [];
    const slots = slotsFor(typeLine, items, build?.game);
    const worn = items.filter((it) => slots.includes(it.slot));
    if (!slots.length) return null;
    const sum = summary(build.stats);
    const candDef = defence(listingLines);
    const candOff = offence(listingLines);
    const options = (worn.length ? worn : [null]).map((it) => {
      const lines = it ? itemLines(it, normalize, valueOf) : [];
      const wornDef = defence(lines);
      // Old saved builds have no item properties: then armour etc. stay out.
      const wornProps = it ? it.defences || null : { armour: 0, evasion: 0, es: 0 };
      const e = ehpChange(sum, wornDef, candDef, wornProps, listingProps);
      const dOff = candOff - offence(lines);
      return { it, e, dOff };
    });
    options.sort((a, b) => (b.e?.factor ?? 1) - (a.e?.factor ?? 1) || b.dOff - a.dOff);
    const best = options[0];
    const pct = best.e ? (best.e.factor - 1) * 100 : null;
    return {
      slot: best.it?.slot || slots[0],
      label: best.it ? `${best.it.slotLabel || best.it.slot}: ${best.it.name}` : `${SLOT_DE[slots[0]] || slots[0]} (leer im Build)`,
      ehp: best.e ? { pct, value: sum.ehp ? sum.ehp * best.e.factor : null, parts: best.e.parts } : null,
      warnings: best.e?.warnings || [],
      dps: { trend: Math.abs(best.dOff) < 0.5 ? 0 : best.dOff > 0 ? 1 : -1, delta: best.dOff }
    };
  }

  /**
   * How much better a listing is, or null if nothing can be said.
   * exact: { score, base } of a weighted search; else the result of compare().
   * Returns { pct, dpsUp }.
   */
  function gain(cmp, exact) {
    if (exact && exact.base > 0 && Number.isFinite(exact.score))
      return { pct: ((exact.score - exact.base) / exact.base) * 100, dpsUp: false };
    if (!cmp || (!cmp.ehp && !cmp.dps.trend)) return null;
    return { pct: cmp.ehp ? cmp.ehp.pct : 0, dpsUp: cmp.dps.trend > 0 };
  }

  /** Should a Live hit ring? Without anything to compare: yes. */
  const worthAlert = (g, minPct) => !g || g.pct >= minPct || g.dpsUp;

  globalThis.TDBuild = { summary, short, slotsFor, itemLines, pobModValue, defence, offence, ehpChange, compare, gain, worthAlert };
})();
