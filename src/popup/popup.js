/* PoE TradeDeck – popup UI. */
const Store = globalThis.TDStore;
const { parseUrl } = globalThis.TDSite;

const $ = (sel) => document.querySelector(sel);
const GAME_LABEL = { poe1: "PoE 1", poe2: "PoE 2" };

let activePage = null; // parsed URL of the active tab, if it is a trade page

// ---------- small DOM helpers ----------
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

function empty(text) {
  const p = $("#empty").content.firstElementChild.cloneNode(true);
  p.textContent = text;
  return p;
}

const fmtDate = (ts) =>
  new Date(ts).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const SLOT_ICONS = {
  bow: { label: "Bogen", path: "M4 2.5c5.5 1.5 5.5 9.5 0 11M4 2.5v11M3 8h10.5M11.5 6l2 2-2 2" },
  crossbow: { label: "Armbrust", path: "M3 5c3.5 0 6.5 1 10 0M8 2v12M5 11l3-3 3 3M6.5 4L8 2l1.5 2" },
  sword: { label: "Schwert", path: "M13.5 2.5L6 10M4.5 8.5l3 3M3 13l2.5-2.5M10.5 2.5h3v3" },
  axe: { label: "Axt", path: "M3 13L11.5 4.5M8.5 3.5c2-1 4.5-.5 5 2s-1 4.5-3 5l-2-2.5 1-2.5-1-2z" },
  mace: { label: "Streitkolben / Hammer", path: "M3 13l6.5-6.5M8.5 3.5l4 4-2 2-4-4 2-2zM11 2l3 3" },
  dagger: { label: "Dolch", path: "M12.5 3.5L7 9M5.5 7.5l3 3M3.5 12.5L6.5 9.5" },
  claw: { label: "Klaue", path: "M4 12.5c1-4 3.5-7 8-9M6.5 13c1-3.2 3-5.5 6.5-7M9.5 13c.8-2 2-3.5 4-4.5" },
  staff: { label: "Stab / Kampfstab", path: "M3.5 13.5l9-11M11 2.5a2 2 0 1 1 2.5 2.5" },
  wand: { label: "Zauberstab", path: "M3 13l7.5-7.5M11.5 2v2M14 4.5h-2M13 2.5l-1 1M9 2.5l.5 1" },
  spear: { label: "Speer", path: "M3 13l8.5-8.5M10 3l3.5-.5-.5 3.5-3-3z" },
  flail: { label: "Flegel", path: "M3 13l5-5M8 8c1.5-1.5 2.5-1.5 3.5-.5M12.5 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" },
  quiver: { label: "Köcher", path: "M5 5l5-2 2 8.5-5 2L5 5zM6 4l-.5-2M8.5 3.2L9 1.5" },
  focus: { label: "Fokus", path: "M8 2.5c2.8 0 4.5 2.5 4.5 5.5S10.8 13.5 8 13.5 3.5 11 3.5 8 5.2 2.5 8 2.5zm0 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" },
  offhand: { label: "Schild / Offhand", path: "M8 2L3 4v4c0 3.2 2.2 5.4 5 6 2.8-.6 5-2.8 5-6V4L8 2z" },
  weapon: { label: "Waffe", path: "M13.5 2.5L6 10l-1.5-1.5L3 10l3 3 1.5-1.5L6 10l7.5-7.5zM3 13l2-2" },
  helmet: { label: "Helm", path: "M4 9V7a4 4 0 0 1 8 0v2l1 2H3l1-2zm2 0h4" },
  body: { label: "Rüstung", path: "M5 3L2.5 5.5 4 7.5 5 6.5V13h6V6.5l1 1 1.5-2L11 3l-1.5 1.5h-3L5 3z" },
  gloves: { label: "Handschuhe", path: "M5 13V7a1 1 0 0 1 2 0v1h1V5.5a1 1 0 0 1 2 0V8h1V6.5a1 1 0 0 1 2 0V11a2 2 0 0 1-2 2H5z" },
  boots: { label: "Stiefel", path: "M5 3h4v6l3.5 1.5V13H4v-2l1-1V3z" },
  amulet: { label: "Amulett", path: "M4 3c0 2.5 1.8 4.5 4 4.5S12 5.5 12 3M8 7.5L5.8 10.5 8 13.5l2.2-3L8 7.5z" },
  ring: { label: "Ring", path: "M8 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0-2.5l1.5 1.5-1.5 1-1.5-1L8 2.5z" },
  belt: { label: "Gürtel", path: "M2 6h12v4H2V6zm4.5-1h3v6h-3V5z" },
  flask: { label: "Flask", path: "M6.5 2h3v2.2L12 9.5A2.5 2.5 0 0 1 9.7 13H6.3A2.5 2.5 0 0 1 4 9.5l2.5-5.3V2z" },
  charm: { label: "Charm", path: "M8 2l1.8 3.6L14 6.2l-3 2.9.7 4.1L8 11.3 4.3 13.2 5 9.1 2 6.2l4.2-.6L8 2z" },
  jewel: { label: "Juwel", path: "M8 2l5 6-5 6-5-6 5-6z" }
};

function detectSlot(search) {
  const raw = `${search.slot || ""} ${search.name || ""}`.toLowerCase();
  if (/\b(crossbow|armbrust)\b/.test(raw)) return "crossbow";
  if (/\b(bow|shortbow|longbow|bogen)\b/.test(raw)) return "bow";
  if (/\b(quiver|köcher)\b/.test(raw)) return "quiver";
  if (/\b(focus|fokus|tome)\b/.test(raw)) return "focus";
  if (/\b(flail|flegel)\b/.test(raw)) return "flail";
  if (/\b(spear|lance|pike|speer|fork)\b/.test(raw)) return "spear";
  if (/\b(wand|zauberstab)\b/.test(raw)) return "wand";
  if (/\b(quarterstaff|warstaff|staff|stab)\b/.test(raw)) return "staff";
  if (/\b(claw|talon|ripper|klaue)\b/.test(raw)) return "claw";
  if (/\b(dagger|kris|stiletto|sai|dolch)\b/.test(raw)) return "dagger";
  if (/\b(greataxe|axe|cleaver|chopper|axt)\b/.test(raw)) return "axe";
  if (/\b(mace|hammer|maul|club|sceptre|scepter|kolben)\b/.test(raw)) return "mace";
  // Swords: also compound names ("Shortsword", "Broadsword", "Einhandschwert", "onesword")
  // and the PoE 1/2 sword & rapier base types.
  if (
    /(sword|schwert)/.test(raw) ||
    /\b(rapier|blade|foil|sabre|saber|scimitar|falchion|cutlass|estoc|gladius|baselard|grappler|tiger hook|spike|pecoraro|klinge|degen|säbel)s?\b/.test(raw)
  ) {
    return "sword";
  }
  if (/\b(weapon\s*2|offhand|shield|buckler|schild)\b/.test(raw)) return "offhand";
  if (/\b(weapon\s*1|waffe)\b/.test(raw) || /\b(one|two)[\s-]*hand(ed)?\b|\b(ein|zwei)hand/.test(raw)) return "weapon";
  if (/\b(helmet|helm|greathelm|circlet|hood|mask|crown|cap|hat|burgonet|bascinet)\b/.test(raw)) return "helmet";
  if (/\b(body|armour|armor|rüstung|plate|robe|vestment|brigandine|coat|jacket|tunic|6-?link)\b/.test(raw)) return "body";
  if (/\b(gloves|handschuhe|gauntlets|mitts|bracers|wraps)\b/.test(raw)) return "gloves";
  if (/\b(boots|stiefel|greaves|slippers|shoes|sabatons)\b/.test(raw)) return "boots";
  if (/\b(amulet|amulett|talisman|ashes of the stars)\b/.test(raw)) return "amulet";
  if (/\b(ring|taming|kalandra's touch)\b/.test(raw)) return "ring";
  if (/\b(belt|gürtel|mageblood|headhunter|stygian|sash)\b/.test(raw)) return "belt";
  if (/\b(flask|flasche)\b/.test(raw)) return "flask";
  if (/\b(charm)\b/.test(raw)) return "charm";
  if (/\b(jewel|juwel|cluster|timeless|voices)\b/.test(raw)) return "jewel";
  return null;
}

function slotBadge(search) {
  const key = detectSlot(search);
  const spec = key && SLOT_ICONS[key];
  if (!spec) return null;
  const wrap = document.createElement("span");
  wrap.className = "slot-ico";
  wrap.title = spec.label;
  wrap.setAttribute("aria-label", spec.label);
  wrap.innerHTML = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="${spec.path}"/></svg>`;
  return wrap;
}

// ---------- tabs ----------
document.querySelectorAll(".tabs button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b === btn));
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `tab-${btn.dataset.tab}`));
  })
);

const Build = globalThis.TDBuild;

// ---------- folders (dialog window: popup/folder.html) ----------
const Asc = globalThis.TDAsc;

// The side panel is too narrow for the portraits, so creating and editing a
// folder happens in a separate small window.
function openFolderDialog(name = "", { thenSave = false } = {}) {
  const params = new URLSearchParams();
  if (name) params.set("edit", name);
  if (thenSave) params.set("save", "1"); // put the pending search into the new folder
  const query = params.toString();
  const url = chrome.runtime.getURL(`popup/folder.html${query ? `?${query}` : ""}`);
  chrome.windows.create({ url, type: "popup", width: 600, height: 860 });
}
$("#folder-new").addEventListener("click", () => openFolderDialog());

// "PoB importieren" sits next to "+ Neuer Ordner" and opens the import box below.
$("#pob-toggle").addEventListener("click", () => ($("#pob").open = !$("#pob").open));
$("#pob").addEventListener("toggle", () => {
  $("#pob-toggle").setAttribute("aria-expanded", $("#pob").open);
  if ($("#pob").open) $("#pob-input").focus();
});

// ---------- saved searches ----------
let dragState = null; // { kind: "item" | "folder", id: string }

async function getCollapsedFolders() {
  const { collapsedFolders } = await chrome.storage.local.get("collapsedFolders");
  return new Set(Array.isArray(collapsedFolders) ? collapsedFolders : []);
}

async function toggleFolderCollapsed(name) {
  const set = await getCollapsedFolders();
  if (set.has(name)) set.delete(name);
  else set.add(name);
  await chrome.storage.local.set({ collapsedFolders: [...set] });
  renderSearches();
}

async function renderSearches() {
  const [all, folders, collapsed, { activeLive }, activeBuild, history] = await Promise.all([
    Store.get("searches"),
    Store.get("folders"),
    getCollapsedFolders(),
    chrome.storage.local.get("activeLive"),
    Store.get("activeBuild"),
    Store.get("priceHistory")
  ]);
  const liveMap = activeLive && typeof activeLive === "object" ? activeLive : {};
  const activeLiveCount = Object.keys(liveMap).length;
  const list = all;
  const box = $("#search-list");
  box.replaceChildren();
  const meta = new Map(folders.map((f) => [f.name, f]));

  if (activeLiveCount >= 50) {
    box.append(
      el("div", {
        className: "live-limit-warn",
        role: "alert",
        textContent: "⚠ Limit erreicht: 50/50 Live-Suchen parallel aktiv. Beende zuerst eine Live-Suche, um eine weitere zu starten."
      })
    );
  }

  if (!list.length && !folders.length) return box.append(empty("Noch keine gespeicherten Suchen."));

  // Preserve saved folder order; any implicit folders from searches follow; "Ohne Ordner" ("") last.
  const groups = new Map(folders.map((f) => [f.name, []]));
  list.forEach((s) => groups.set(s.folder || "", [...(groups.get(s.folder || "") || []), s]));
  const orderedFolders = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : 0));

  orderedFolders.forEach((folder) => {
    const items = groups.get(folder);
    const asc = meta.get(folder)?.asc || null;
    const isCollapsed = collapsed.has(folder);
    const head = el("div", { className: `folder${isCollapsed ? " is-collapsed" : ""}` });

    if (folder) {
      head.draggable = true;
      head.addEventListener("dragstart", (e) => {
        dragState = { kind: "folder", id: folder };
        head.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", `folder:${folder}`);
      });
      head.addEventListener("dragend", () => {
        dragState = null;
        box.querySelectorAll(".dragging, .drop-over").forEach((n) => n.classList.remove("dragging", "drop-over"));
      });
    }

    head.addEventListener("dragover", (e) => {
      if (!dragState) return;
      if (dragState.kind === "folder" && (!folder || dragState.id === folder)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      head.classList.add("drop-over");
    });
    head.addEventListener("dragleave", () => head.classList.remove("drop-over"));
    head.addEventListener("drop", async (e) => {
      e.preventDefault();
      head.classList.remove("drop-over");
      if (!dragState) return;
      if (dragState.kind === "folder" && folder && dragState.id !== folder) {
        await Store.reorderFolders(dragState.id, folder, orderedFolders);
        renderSearches();
      } else if (dragState.kind === "item") {
        // Dropped onto folder header -> move item into this folder (at the top of its items).
        const firstId = items[0]?.id || null;
        if (dragState.id !== firstId) {
          await Store.moveSearch(dragState.id, firstId, folder);
          renderSearches();
        }
      }
    });

    if (folder) {
      head.append(
        el(
          "button",
          { type: "button", className: "asc-btn", title: "Ordner bearbeiten", onclick: () => openFolderDialog(folder) },
          Asc.icon(asc)
        )
      );
    }

    const titleBtn = el(
      "button",
      {
        type: "button",
        className: "folder-toggle",
        title: isCollapsed ? "Ordner aufklappen" : "Ordner einklappen",
        onclick: () => toggleFolderCollapsed(folder)
      },
      el("span", { className: "folder-name", textContent: `${folder || "Ohne Ordner"} (${items.length})` }),
      el("span", { className: "folder-chevron", textContent: isCollapsed ? "▸" : "▾" })
    );
    head.append(titleBtn);

    if (folder) {
      head.append(
        el("button", {
          type: "button",
          className: "icon-act",
          textContent: "✎",
          title: "Ordner umbenennen / Bild ändern",
          onclick: () => openFolderDialog(folder)
        })
      );
      head.append(globalThis.TDExtras.shareButton(folder, meta.get(folder), items));
      if (!items.length) {
        head.append(
          el("button", {
            type: "button",
            className: "del tiny",
            textContent: "✕",
            title: "Leeren Ordner löschen",
            onclick: async () => {
              await Store.removeFolder(folder);
              renderSearches();
            }
          })
        );
      }
      head.append(el("span", { className: "drag-grip", title: "Ordner ziehen zum Sortieren", textContent: "⬍" }));
    }

    box.append(head);

    // Linked build: numbers + "active" switch (the trade page compares listings with it).
    const fb = folder ? meta.get(folder)?.build : null;
    if (fb) {
      const on = activeBuild === folder;
      const sum = Build.summary(fb.stats);
      const nums = [
        sum.dps !== null ? `⚔ ${Build.short(sum.dps)} DPS` : "",
        sum.ehp !== null ? `🛡 ${Build.short(sum.ehp)} EHP` : sum.life !== null ? `♥ ${Build.short(sum.life)} Leben` : ""
      ].filter(Boolean);
      box.append(
        el(
          "div",
          { className: `folder-build${on ? " is-active" : ""}` },
          el("button", {
            type: "button",
            className: `ghost tiny build-toggle${on ? " is-active" : ""}`,
            role: "switch",
            ariaChecked: String(on),
            title: on
              ? "Build aktiv: Die Trade-Seite vergleicht Angebote mit deinen Items. Klicken zum Ausschalten."
              : "Build aktivieren: Die Trade-Seite vergleicht Angebote mit den Items dieses Builds.",
            textContent: on ? "◉ Aktiv" : "○ Aktivieren",
            onclick: async () => {
              await Store.set("activeBuild", on ? null : folder);
              renderSearches();
            }
          }),
          el("span", {
            className: "folder-build-nums",
            textContent: nums.join(" · ") || fb.title.replace(/^PoB:\s*/, ""),
            title: `${fb.title.replace(/^PoB:\s*/, "")} · ${fb.items.length} Items · geladen ${new Date(fb.loadedAt).toLocaleString("de-DE")}`
          }),
          globalThis.TDExtras.shopButton(folder, meta.get(folder))
        )
      );
      const shop = globalThis.TDExtras.shopPanel(folder, meta.get(folder));
      if (shop) box.append(shop);
    }
    if (isCollapsed) return;

    if (folder && !items.length) {
      box.append(el("p", { className: "hint small folder-empty", textContent: "Leer. Suche hierher ziehen oder beim Speichern wählen." }));
    }

    items.forEach((s) => {
      const open = async () => {
        // Opening a search of a folder with a linked build makes that build the active one.
        if (fb && activeBuild !== folder) await Store.set("activeBuild", folder);
        chrome.tabs.create({ url: s.url });
      };
      const isLive = Number.isInteger(liveMap[s.id]);
      const toggleLive = async () => {
        const res = await chrome.runtime.sendMessage({ type: "toggle-live", searchId: s.id, url: s.url });
        if (res?.limit) {
          let warn = box.querySelector(".live-limit-warn");
          if (!warn) {
            warn = el("div", { className: "live-limit-warn", role: "alert" });
            box.prepend(warn);
          }
          warn.textContent = `⚠ ${res.error || "Maximal 50 Live-Suchen gleichzeitig möglich."}`;
          return;
        }
        renderSearches();
      };
      const row = el(
        "div",
        { className: `item ${s.game || ""}`.trim(), draggable: true },
        el("span", { className: "drag-grip", title: "Ziehen zum Sortieren oder in anderen Ordner verschieben", textContent: "⬍" }),
        slotBadge(s),
        el(
          "div",
          { className: "main" },
          el("div", { className: "title", textContent: s.name, title: s.url }),
          el(
            "div",
            { className: "sub" },
            s.upgrade ? el("span", { className: "up-tag", textContent: "⬆ Upgrade", title: "Gewichtete Suche (Weighted Sum)" }) : null,
            [GAME_LABEL[s.game], s.league].filter(Boolean).join(" · "),
            s.priceLimit ? el("span", { className: "price-cap", textContent: s.priceLimit, title: "Gesetzter Preisfilter" }) : null,
            s.upgrade?.current?.score > 0
              ? el("span", { className: "price-cap up-cap", textContent: `Dein Item Σ ${fmtScore(s.upgrade.current.score)}` })
              : null
          ),
          globalThis.TDExtras.priceLine(history[s.id])
        ),
        s.upgrade
          ? el("button", {
              className: `icon-act${openUpgrades.has(s.id) ? " is-on" : ""}`,
              textContent: "⬆",
              title: "Upgrade-Suche: Gewichte, Vergleichs-Item, Mindestwert",
              onclick: () => {
                if (openUpgrades.has(s.id)) openUpgrades.delete(s.id);
                else openUpgrades.add(s.id);
                renderSearches();
              }
            })
          : null,
        el("button", { textContent: "Öffnen", onclick: open }),
        s.url.includes("?q=")
          ? null
          : el("button", {
              className: isLive ? "is-live" : "",
              textContent: isLive ? "● Live" : "Live",
              title: isLive
                ? "Live-Suche läuft im Hintergrund – klicken zum Beenden"
                : "Live-Suche im Hintergrund starten",
              onclick: toggleLive
            }),
        el("button", {
          className: "icon-act",
          textContent: "✎",
          title: "Suche umbenennen",
          onclick: async () => {
            const next = prompt("Neuer Name für diese Suche:", s.name);
            if (next && next.trim() && next.trim() !== s.name) {
              await Store.renameSearch(s.id, next.trim());
              renderSearches();
            }
          }
        }),
        el("button", {
          className: "del",
          textContent: "✕",
          title: "Löschen",
          onclick: async () => {
            await Store.removeSearch(s.id);
            renderSearches();
          }
        })
      );

      row.addEventListener("dragstart", (e) => {
        dragState = { kind: "item", id: s.id };
        row.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", `item:${s.id}`);
      });
      row.addEventListener("dragend", () => {
        dragState = null;
        box.querySelectorAll(".dragging, .drop-over").forEach((n) => n.classList.remove("dragging", "drop-over"));
      });
      row.addEventListener("dragover", (e) => {
        if (!dragState || dragState.kind !== "item" || dragState.id === s.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        row.classList.add("drop-over");
      });
      row.addEventListener("dragleave", () => row.classList.remove("drop-over"));
      row.addEventListener("drop", async (e) => {
        e.preventDefault();
        row.classList.remove("drop-over");
        if (!dragState || dragState.kind !== "item" || dragState.id === s.id) return;
        await Store.moveSearch(dragState.id, s.id, folder);
        renderSearches();
      });

      box.append(row);
      if (s.upgrade && openUpgrades.has(s.id)) box.append(upgradePanel(s));
    });
  });
}

// ---------- upgrade searches (weighted sum, e.g. from PoB "Trade for these items") ----------
const Up = globalThis.TDUpgrade;
const { matchesStat, modLineValue } = globalThis.TDSite;
const openUpgrades = new Set(); // search ids whose upgrade panel is open
const fmtScore = (v) => (Math.round(v * 10) / 10).toLocaleString("de-DE");

/** PoB item that fits a search: same slot (PoB-created searches), else the same item kind. */
function guessCompareItem(s, items) {
  if (s.slot) {
    const i = items.findIndex((it) => it.slot === s.slot);
    if (i >= 0) return i;
  }
  const want = detectSlot(s);
  return want ? items.findIndex((it) => detectSlot({ slot: it.slot, name: `${it.base} ${it.name}` }) === want) : -1;
}

function upgradePanel(s) {
  const panel = el("div", { className: "up-panel" }, el("p", { className: "hint small", textContent: "Lade Gewichte …" }));
  fillUpgradePanel(panel, s).catch((err) => panel.replaceChildren(el("p", { className: "hint small", textContent: err.message })));
  return panel;
}

async function fillUpgradePanel(panel, s) {
  const up = s.upgrade;
  const weights = [...(up.weights || [])].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  let labels = {};
  try {
    labels = Up.statTexts(await tradeStats(s.game), weights.map((w) => w.id));
  } catch {
    /* show the ids instead */
  }
  const texts = Object.fromEntries(Object.entries(labels).map(([id, t]) => [id, normalizeStat(t)]));
  const maxW = Math.max(...weights.map((w) => Math.abs(w.weight)), 1e-9);

  const pob = await Store.get("pobLast");
  const items = pob && pob.game === s.game ? pob.items || [] : [];
  const cur = up.current;
  const score = (it) => Up.scoreLines(Up.pobItemLines(it, normalizeStat, modLineValue), weights, texts, matchesStat).score;
  const setCurrent = async (current) => {
    await Store.updateSearch(s.id, (old) => ({ upgrade: { ...old.upgrade, current } }));
    renderSearches();
  };

  // Compare item: an item of the last PoB import, or a score typed in.
  let selIdx = cur?.slot !== undefined ? items.findIndex((it) => it.slot === cur.slot) : -1;
  if (!cur && items.length) {
    const guess = guessCompareItem(s, items);
    if (guess >= 0 && Object.keys(texts).length) {
      const it = items[guess];
      await setCurrent({ score: score(it), label: `${it.slotLabel}: ${it.name}`, slot: it.slot });
      return;
    }
  }
  const select = el(
    "select",
    { ariaLabel: "Vergleichs-Item" },
    el("option", { value: "-1", textContent: items.length ? "– kein Vergleich –" : "– kein PoB-Build geladen –" }),
    ...items.map((it, i) =>
      el("option", {
        value: String(i),
        textContent: `${it.slotLabel}: ${it.rarity === "RARE" ? `${it.name} (${it.base})` : it.name}`,
        selected: i === selIdx
      })
    )
  );
  select.addEventListener("change", () => {
    const i = Number(select.value);
    const it = items[i];
    setCurrent(it ? { score: score(it), label: `${it.slotLabel}: ${it.name}`, slot: it.slot } : null);
  });
  const manual = el("input", {
    type: "number",
    min: "0",
    step: "1",
    placeholder: "Score",
    ariaLabel: "Score des aktuellen Items von Hand",
    value: cur && cur.slot === undefined ? String(cur.score) : ""
  });
  manual.addEventListener("change", () => {
    const v = Number(manual.value);
    setCurrent(v > 0 ? { score: v, label: "von Hand" } : null);
  });

  const pct = Number.isFinite(up.pct) ? up.pct : 10;
  const minFor = (p) => (cur?.score > 0 ? Math.ceil(cur.score * (1 + p / 100)) : null);
  const out = el("output", { textContent: `+${pct} %` });
  const minInfo = el("p", { className: "hint small" });
  const showMin = (p) => {
    out.textContent = `+${p} %`;
    const m = minFor(p);
    minInfo.textContent = m !== null ? `Mindestwert der Suche: Σ ${m}` : "Erst ein Vergleichs-Item wählen.";
  };
  showMin(pct);
  const range = el("input", { type: "range", min: "0", max: "60", step: "5", value: String(pct), ariaLabel: "Mindestens besser um (Prozent)" });
  range.addEventListener("input", () => showMin(Number(range.value)));
  range.addEventListener("change", () => Store.updateSearch(s.id, (old) => ({ upgrade: { ...old.upgrade, pct: Number(range.value) } })));

  const status = el("p", { className: "hint small", role: "status" });
  const rebuild = el("button", {
    type: "button",
    className: "primary",
    textContent: "Suche mit Mindestwert neu erstellen",
    disabled: !(cur?.score > 0) || !up.query
  });
  rebuild.addEventListener("click", async () => {
    const min = minFor(Number(range.value));
    if (min === null || !up.query) return;
    rebuild.disabled = true;
    try {
      status.textContent = "Erstelle Suche auf der Trade-Seite …";
      const body = Up.withMinimum(up.query, min);
      const url = await Pob.searchUrl(s.game, s.league || "Standard", body, (sec) => (status.textContent = `Trade-Seite bremst, warte ${sec} s …`));
      await Store.updateSearch(s.id, (old) => ({ url, upgrade: { ...old.upgrade, query: body, min, pct: Number(range.value) } }));
      status.textContent = `Neue Suche: Σ ≥ ${min}, nach Score sortiert. Läuft sie schon live, Live einmal neu starten.`;
      setTimeout(renderSearches, 2500);
    } catch (err) {
      status.textContent = `Fehlgeschlagen: ${err.message}`;
      rebuild.disabled = false;
    }
  });

  const parts = [
    el("h4", { textContent: `Gewichte (${weights.length})` }),
    el(
      "div",
      { className: "up-weights" },
      ...weights.flatMap((w) => [
        el("span", { className: "up-w-text", textContent: labels[w.id] || w.id, title: w.id }),
        el("span", { className: "up-w-bar" }, el("i", { style: `width:${Math.round((Math.abs(w.weight) / maxW) * 100)}%` })),
        el("span", { className: "up-w-val", textContent: String(Math.round(w.weight * 100) / 100) })
      ])
    ),
    el("h4", { textContent: "Vergleichen mit" }),
    el("div", { className: "up-cmp" }, select, manual),
    !items.length
      ? el("p", { className: "hint small", textContent: "Tipp: Oben „PoB importieren“ → Build laden. Danach stehen deine Items hier zur Auswahl." })
      : null,
    cur?.score > 0
      ? el("p", { className: "up-cur" }, "Dein Item: ", el("b", { textContent: `Σ ${fmtScore(cur.score)}` }), cur.label ? ` · ${cur.label}` : "")
      : null,
    el("h4", { textContent: "Mindestens besser um" }),
    el("div", { className: "up-min" }, range, out),
    minInfo,
    rebuild,
    status
  ];
  panel.replaceChildren(...parts.filter(Boolean));
}


// ---------- "★ Aktuelle Suche speichern": choose a folder ----------
let suggestedName = "";
let suggestedPriceLimit = "";
let suggestedUpgrade = null; // weights of the open search, if it is a weighted sum

const currentSearch = () => ({
  name: $("#save-name").value.trim() || suggestedName || "Suche",
  priceLimit: suggestedPriceLimit || "",
  ...(suggestedUpgrade ? { upgrade: { ...suggestedUpgrade, current: null, pct: 10 } } : {}),
  url: activePage.canonical,
  game: activePage.game,
  league: activePage.league
});

async function saveTo(folder) {
  if (!activePage?.queryId) return;
  await Store.addSearch({ ...currentSearch(), folder });
  closeSaveDialog();
  renderSearches();
}

async function openSaveDialog() {
  if (!activePage?.queryId) return;
  const [folders, searches] = await Promise.all([Store.get("folders"), Store.get("searches")]);
  const meta = new Map(folders.map((f) => [f.name, f]));
  const names = [...new Set([...folders.map((f) => f.name), ...searches.map((s) => s.folder).filter(Boolean)])].sort(
    (a, b) => a.localeCompare(b)
  );
  const count = (name) => searches.filter((s) => (s.folder || "") === name).length;
  const row = (name, icon) =>
    el(
      "button",
      { type: "button", className: "save-folder", onclick: () => saveTo(name) },
      icon,
      el("span", { className: "save-folder-name", textContent: name || "Ohne Ordner" }),
      el("span", { className: "save-folder-count", textContent: String(count(name)) })
    );
  $("#save-folders").replaceChildren(
    ...names.map((n) => row(n, Asc.icon(meta.get(n)?.asc || null, 30))),
    row("", el("span", { className: "asc-icon none", textContent: "—", style: "width:30px;height:30px" }))
  );
  $("#save-name").value = suggestedName;
  $("#save-dlg").hidden = false;
  $("#save-name").select();
}

function closeSaveDialog() {
  $("#save-dlg").hidden = true;
}

$("#save-open").addEventListener("click", openSaveDialog);
$("#save-cancel").addEventListener("click", closeSaveDialog);
$("#save-dlg").addEventListener("click", (e) => e.target === $("#save-dlg") && closeSaveDialog());
document.addEventListener("keydown", (e) => e.key === "Escape" && !$("#save-dlg").hidden && closeSaveDialog());
$("#save-new-folder").addEventListener("click", async () => {
  if (!activePage?.queryId) return;
  // The folder window stores the search once the folder exists.
  await chrome.storage.local.set({ pendingSave: currentSearch() });
  closeSaveDialog();
  openFolderDialog("", { thenSave: true });
});

// ---------- Path of Building import ----------
const Pob = globalThis.TDPob;
const { normalizeStat } = globalThis.TDSite;
let pobBuild = null;

const pobStatus = (msg) => ($("#pob-status").textContent = msg);

const tradeStats = (game) => globalThis.TDUpgrade.tradeStats(game);

function renderPobPreview() {
  const box = $("#pob-items");
  box.replaceChildren(
    ...pobBuild.items.map((it, i) =>
      el(
        "label",
        { className: "pob-item" },
        // Magic/normal items (flasks etc.) are rarely worth a search: unticked by default.
        Object.assign(el("input", { type: "checkbox", checked: it.rarity !== "MAGIC" && it.rarity !== "NORMAL" }), {
          value: String(i)
        }),
        el("span", { className: "pob-slot", textContent: it.slotLabel }),
        el("span", {
          className: `pob-name ${it.rarity === "UNIQUE" || it.rarity === "RELIC" ? "u" : it.rarity === "RARE" ? "r" : ""}`,
          textContent: it.rarity === "RARE" ? `${it.base} (Rare)` : it.rarity === "MAGIC" ? `${it.name} (Magic)` : it.name
        })
      )
    )
  );
  $("#pob-folder").value = pobBuild.title;
  $("#pob-preview").hidden = false;
  $("#pob-items").dispatchEvent(new Event("change"));
}

$("#pob-items").addEventListener("change", () => {
  const n = $("#pob-items").querySelectorAll("input:checked").length;
  $("#pob-save").textContent = `${n} Suche${n === 1 ? "" : "n"} speichern`;
  $("#pob-save").disabled = n === 0;
});

// "Abbrechen": discard the loaded build without saving anything and close the import box.
$("#pob-cancel").addEventListener("click", () => {
  pobBuild = null;
  $("#pob-preview").hidden = true;
  $("#pob-items").replaceChildren();
  $("#pob-input").value = "";
  pobStatus("");
  $("#pob").open = false;
});

$("#pob-load").addEventListener("click", async () => {
  const raw = $("#pob-input").value.trim();
  if (/^drachenlord$/i.test(raw)) {
    const s = await Store.get("settings");
    const next = !s.secretSounds;
    await saveSetting("secretSounds", next);
    renderSoundOptions(next, s.liveSoundId);
    $("#pob-input").value = "";
    if (next) {
      Sounds.play("meddl", Number($("#set-volume").value) || 0.5, true);
      pobStatus("🐉 Geheime Live-Sounds freigeschaltet (siehe ⚙ → Live-Alarme).");
    } else {
      pobStatus("Geheime Live-Sounds wieder ausgeblendet.");
    }
    return;
  }
  $("#pob-preview").hidden = true;
  pobBuild = null;
  try {
    pobStatus("Lade Build …");
    const code = await Pob.resolveCode($("#pob-input").value);
    const build = Pob.parseBuild(await Pob.decodeCode(code));
    if (!build.items.length) throw new Error("Im Build sind keine ausgerüsteten Items.");
    const chosen = $("#pob-game").value;
    build.game = chosen === "auto" ? build.game : chosen;
    pobBuild = build;
    // Kept as the compare item source for upgrade searches.
    await Store.set("pobLast", { title: build.title, game: build.game, items: build.items, loadedAt: Date.now() });
    pobStatus(`${build.items.length} Items gefunden · ${build.game === "poe2" ? "PoE 2" : "PoE 1"}`);
    renderPobPreview();
  } catch (err) {
    pobStatus(err.message);
  }
});

// The trade URL needs a league: take the open trade tab's league, else the one
// of the newest saved search for the same game, else "Standard".
async function pobLeague(game) {
  if (activePage?.game === game && activePage.league) return activePage.league;
  const recent = (await Store.get("searches")).find((s) => s.game === game && s.league);
  return recent?.league || "Standard";
}

$("#pob-save").addEventListener("click", async () => {
  if (!pobBuild) return;
  const league = await pobLeague(pobBuild.game);
  const picked = [...$("#pob-items").querySelectorAll("input:checked")].map((c) => pobBuild.items[Number(c.value)]);
  let statIndex = null;
  if (Pob.needsStats(picked)) {
    try {
      pobStatus("Lade Mod-Liste der Trade-Seite …");
      statIndex = Pob.indexStats(await tradeStats(pobBuild.game), normalizeStat);
    } catch {
      pobStatus("Mod-Liste nicht erreichbar – Rares werden nur nach Basistyp gesucht.");
    }
  }
  const folder = $("#pob-folder").value.trim() || pobBuild.title;
  const build = pobBuild;
  $("#pob-save").disabled = true;
  // Ask the trade site for real search links first (filters stay set, "Live" works).
  // If it refuses, the old "?q=" link is kept so nothing is lost.
  const urls = [];
  let fallbacks = 0;
  for (const [i, it] of picked.entries()) {
    const q = Pob.buildQuery(it, statIndex, normalizeStat);
    pobStatus(`Erstelle Suche ${i + 1}/${picked.length} auf der Trade-Seite …`);
    try {
      urls.push(
        await Pob.searchUrl(build.game, league, q, (s) =>
          pobStatus(`Suche ${i + 1}/${picked.length}: Die Trade-Seite erlaubt nur wenige Suchen pro Minute, warte ${s} s …`)
        )
      );
    } catch {
      fallbacks++;
      urls.push(Pob.tradeUrl(build.game, league, q));
    }
  }
  // Save in reverse so the list shows them in slot order (newest first).
  for (const [i, it] of [...picked.entries()].reverse()) {
    await Store.addSearch({
      name: `${it.slotLabel}: ${it.rarity === "RARE" ? it.base : it.name}`,
      slot: it.slot,
      folder,
      url: urls[i],
      game: build.game,
      league
    });
  }
  // Folder icon: the build's ascendancy, else its base class.
  const pick = (n) => n && (Asc.LIST[build.game] || []).find((a) => a.name === n || a.id === n);
  const ascEntry = pick(build.ascendancy) || pick(build.className);
  const known = (await Store.get("folders")).find((f) => f.name === folder);
  if (ascEntry && !known?.asc) await Store.setFolder(folder, { game: build.game, id: ascEntry.id });
  pobStatus(
    `${picked.length} Suchen in „${folder}“ gespeichert (Liga ${league}).` +
      (fallbacks ? ` ${fallbacks} davon ohne Antwort der Trade-Seite gespeichert: Dort fehlen evtl. die Stat-Filter.` : "")
  );
  $("#pob-save").disabled = false;
  $("#pob-preview").hidden = true;
  $("#pob-input").value = "";
  renderSearches();
});

// ---------- active background live searches tab ----------
async function renderActiveLive() {
  const [searches, { activeLive }] = await Promise.all([
    Store.get("searches"),
    chrome.storage.local.get("activeLive")
  ]);
  const liveMap = activeLive && typeof activeLive === "object" ? activeLive : {};
  const activeIds = Object.keys(liveMap).filter((id) => Number.isInteger(liveMap[id]));
  const badge = $("#active-live-badge");
  if (badge) {
    badge.hidden = activeIds.length === 0;
    badge.textContent = String(activeIds.length);
  }
  const summary = $("#active-live-summary");
  if (summary) summary.textContent = `${activeIds.length} / 50 Live-Suchen im Hintergrund aktiv`;
  $("#active-live-stop-all").disabled = activeIds.length === 0;

  const box = $("#active-live-list");
  box.replaceChildren();
  const byId = new Map(searches.map((s) => [s.id, s]));
  const activeSearches = activeIds.map((id) => byId.get(id)).filter(Boolean);
  if (!activeSearches.length) {
    return box.append(empty("Keine Live-Suche aktiv. Starte eine Suche im Tab „Suchen“ per „Live“-Button."));
  }
  activeSearches.forEach((s) => {
    const tabId = liveMap[s.id];
    const focusTab = async () => {
      if (Number.isInteger(tabId)) {
        try {
          const tab = await chrome.tabs.update(tabId, { active: true });
          if (tab?.windowId) await chrome.windows.update(tab.windowId, { focused: true });
          return;
        } catch {
          /* tab closed */
        }
      }
      chrome.tabs.create({ url: `${s.url}/live` });
    };
    box.append(
      el(
        "div",
        { className: `item ${s.game || ""}`.trim() },
        slotBadge(s),
        el(
          "div",
          { className: "main" },
          el("div", { className: "title", textContent: s.name, title: s.url }),
          el(
            "div",
            { className: "sub" },
            [GAME_LABEL[s.game], s.league, s.folder].filter(Boolean).join(" · "),
            s.priceLimit ? el("span", { className: "price-cap", textContent: s.priceLimit, title: "Gesetzter Preisfilter" }) : null
          )
        ),
        el("button", { textContent: "Tab", title: "Zum Hintergrund-Tab wechseln", onclick: focusTab }),
        el("button", {
          className: "is-live",
          textContent: "■ Stop",
          title: "Hintergrund-Live-Suche beenden",
          onclick: async () => {
            await chrome.runtime.sendMessage({ type: "toggle-live", searchId: s.id, url: s.url });
            renderActiveLive();
            renderSearches();
          }
        })
      )
    );
  });
}

$("#active-live-stop-all").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "stop-all-live" });
  renderActiveLive();
  renderSearches();
});

// ---------- live tracker ----------
function fmtAgo(ts) {
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 5) return "gerade eben";
  if (sec < 60) return `vor ${sec} Sek.`;
  const min = Math.round(sec / 60);
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.round(min / 60);
  return `vor ${h} Std.`;
}

function resolveExpireSec(settings) {
  if (settings?.trackerExpireSec !== undefined && settings?.trackerExpireSec !== null) {
    return Math.max(0, Math.round(Number(settings.trackerExpireSec) || 0));
  }
  return Math.max(0, Math.round((Number(settings?.trackerExpireMin) || 0) * 60));
}

// Tracker pin modes: label of the 📌 tag for the hit pinned at the top.
const PIN_MODES = {
  value: "Bestes Preis-Leistungs-Verhältnis",
  stats: "Beste Werte",
  price: "Günstigstes Angebot"
};

// Best value per searched stat within each search: key -> Map(stat -> { max, count }).
function liveStatBest(hits) {
  const groups = new Map();
  for (const h of hits) {
    if (!h?.stats || typeof h.stats !== "object") continue;
    const key = Store.hitSearchKey(h);
    const g = groups.get(key) || new Map();
    for (const [stat, v] of Object.entries(h.stats)) {
      if (typeof v !== "number" || !Number.isFinite(v)) continue;
      const cur = g.get(stat) || { max: -Infinity, count: 0 };
      g.set(stat, { max: Math.max(cur.max, v), count: cur.count + 1 });
    }
    groups.set(key, g);
  }
  return groups;
}

// Upgrade score of a hit ("Σ 187 · +31 %"); the best of its search is marked ▲.
function wscoreChip(h, wbest, baselines) {
  if (typeof h?.wscore !== "number" || !Number.isFinite(h.wscore)) return null;
  const key = Store.hitSearchKey(h);
  const base = baselines.get(key);
  const best = wbest.get(key);
  const isBest = Boolean(best && best.count > 1 && h.wscore >= best.max);
  const delta = base ? Up.deltaText(h.wscore, base) : "";
  const noUp = base ? h.wscore <= base : false;
  return el("span", {
    className: `live-stat live-ws${noUp ? " is-no" : isBest ? " is-best" : ""}`,
    textContent: `${isBest ? "▲ " : ""}Σ ${fmtScore(h.wscore)}${delta ? ` · ${delta}` : ""}`,
    title: base ? `Upgrade-Score · dein Item: Σ ${fmtScore(base)}${noUp ? " (kein Upgrade)" : ""}` : "Upgrade-Score dieser Suche"
  });
}

// Searched stat values of a hit as chips ("98 to maximum life"); the best value of its search is marked ▲.
function statsLine(h, best, ws = null) {
  const stats = h?.stats && typeof h.stats === "object" ? h.stats : {};
  if (!ws && !Object.keys(stats).length) return null;
  const g = best.get(Store.hitSearchKey(h));
  const chips = Object.entries(stats)
    .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
    .map(([k, v]) => {
      const label = k.includes("#") ? k.replace("#", String(v)) : `${k}: ${v}`;
      const info = g?.get(k);
      const isBest = Boolean(info && info.count > 1 && v >= info.max);
      const pct = info && info.max > 0 ? Math.round((v / info.max) * 100) : null;
      return el("span", {
        className: `live-stat${isBest ? " is-best" : ""}`,
        textContent: isBest ? `▲ ${label}` : label,
        title: isBest
          ? "Bester Wert dieser Suche"
          : pct !== null && info.count > 1
            ? `${pct} % vom besten Wert dieser Suche (${info.max})`
            : label
      });
    });
  if (!chips.length && !ws) return null;
  return el("div", { className: "live-stats" }, ws, ...chips);
}

$("#live-pin-modes")?.addEventListener("click", async (e) => {
  const mode = e.target.closest("[data-mode]")?.dataset.mode;
  if (!mode || !PIN_MODES[mode]) return;
  await Store.update("settings", (s) => ({ ...s, trackerPinMode: mode }));
  renderLive();
});

async function renderLive() {
  const [rawHits, settings, searches] = await Promise.all([Store.get("liveHits"), Store.get("settings"), Store.get("searches")]);
  const baselines = Store.upgradeBaselines(searches);
  const expireSec = resolveExpireSec(settings);
  const cutoff = expireSec > 0 ? Date.now() - expireSec * 1000 : 0;
  const allHits = rawHits || [];
  // The pinned offer (per pin mode) is never auto-expired – only a better one replaces it.
  const pinMode = PIN_MODES[settings.trackerPinMode] ? settings.trackerPinMode : "price";
  const cheapest = Store.pinnedLiveHit(allHits, pinMode, baselines);
  const hits = cutoff ? allHits.filter((h) => (h.time || 0) >= cutoff || h.id === cheapest?.id) : allHits;
  if (cutoff && hits.length !== allHits.length) {
    Store.pruneLiveHits(expireSec, pinMode).catch(() => {});
  }
  document.querySelectorAll("#live-pin-modes [data-mode]").forEach((btn) => {
    const active = btn.dataset.mode === pinMode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  const badge = $("#live-badge");
  if (badge) {
    badge.hidden = hits.length === 0;
    badge.textContent = hits.length > 99 ? "99+" : String(hits.length);
  }
  const summary = $("#live-summary");
  if (summary) {
    summary.textContent = hits.length
      ? `${hits.length} Live-Treffer protokolliert`
      : "Noch keine Live-Treffer – öffne eine Suche als „Live“.";
  }
  $("#live-clear").disabled = hits.length === 0;
  const tpBtn = $("#live-auto-confirm");
  const tpOn = Boolean(settings.autoConfirmDemand);
  tpBtn.classList.toggle("is-active", tpOn);
  tpBtn.setAttribute("aria-checked", String(tpOn));
  tpBtn.querySelector(".tp-state").textContent = tpOn ? "An" : "Aus";
  tpBtn.title = tpOn
    ? "Sofort-TP an: „Hideout“ im Tracker teleportiert immer – auch wenn die Trade-Seite wegen „Item is in demand“ nachfragt. Klicken zum Ausschalten."
    : "Sofort-TP aus: Bei „Item is in demand“ fragt die Trade-Seite vor dem Teleport nach. Klicken zum Einschalten.";
  const soundBtn = $("#live-sound-toggle");
  if (soundBtn) {
    const on = Boolean(settings.liveSound);
    soundBtn.textContent = on ? "🔊 Ton" : "🔇 Stumm";
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.title = on ? "Tracker-Sound aktiv – klicken zum Stummschalten" : "Tracker-Sound stumm – klicken zum Aktivieren";
  }
  const box = $("#live-list");
  box.replaceChildren();
  if (!hits.length) {
    return box.append(empty("Neue Treffer aus offenen Live-Suchen erscheinen hier in Echtzeit."));
  }
  // Pin the strictly cheapest hit to the very top until a cheaper one arrives.
  const ordered = cheapest ? [cheapest, ...hits.filter((h) => h.id !== cheapest.id)] : hits;
  const statBest = liveStatBest(hits);
  const wsBest = new Map();
  for (const h of hits) {
    if (typeof h.wscore !== "number" || !Number.isFinite(h.wscore)) continue;
    const k = Store.hitSearchKey(h);
    const cur = wsBest.get(k) || { max: -Infinity, count: 0 };
    wsBest.set(k, { max: Math.max(cur.max, h.wscore), count: cur.count + 1 });
  }

  ordered.forEach((h) => {
    const isPinned = Boolean(cheapest && h.id === cheapest.id);
    const jump = async () => {
      if (Number.isInteger(h.tabId)) {
        try {
          const tab = await chrome.tabs.update(h.tabId, { active: true });
          if (tab?.windowId) await chrome.windows.update(tab.windowId, { focused: true });
          return;
        } catch {
          /* tab closed */
        }
      }
      if (h.url) chrome.tabs.create({ url: h.url });
    };
    const travelHideout = async (e) => {
      const btn = e.currentTarget;
      if (Number.isInteger(h.tabId) && h.rowId) {
        try {
          const res = await chrome.tabs.sendMessage(h.tabId, {
            type: "trigger-hideout",
            rowId: h.rowId,
            autoConfirm: Boolean(settings.autoConfirmDemand)
          });
          if (res?.ok) {
            const label = btn.textContent;
            btn.textContent = `${label} ✓`;
            setTimeout(() => (btn.textContent = label), 1600);
            return;
          }
        } catch {
          /* tab closed or reloaded -> fall back to opening the tab */
        }
      }
      jump();
    };
    const cleanPrice = (h.price || "").replace(/\s*\b(?:fee|gebühr|item is|in demand)\b.*$/i, "").trim();
    const ninjaPill = h.ninja
      ? el("span", {
          className: `live-ninja live-ninja--${h.ninja.cls || "fair"}`,
          title: "poe.ninja Marktpreis & Abweichung",
          textContent:
            h.ninja.pct === null
              ? `poe.ninja ${h.ninja.price}`
              : `poe.ninja ${h.ninja.price} · ${h.ninja.pct > 0 ? "+" : h.ninja.pct < 0 ? "−" : "±"}${Math.abs(h.ninja.pct)} %`
        })
      : null;
    box.append(
      el(
        "div",
        { className: `item ${h.game || ""}${isPinned ? " live-pinned" : ""}`.trim() },
        slotBadge({ name: h.item }),
        el(
          "div",
          { className: "main" },
          isPinned ? el("span", { className: "live-pin-tag", textContent: `📌 ${PIN_MODES[pinMode]}` }) : null,
          el("div", { className: "title", textContent: h.item || "Neues Angebot", title: h.item }),
          el("div", {
            className: "sub",
            textContent: [cleanPrice, h.seller, fmtAgo(h.time)].filter(Boolean).join(" · ")
          }),
          statsLine(h, statBest, wscoreChip(h, wsBest, baselines)),
          ninjaPill
        ),
        el("button", {
          className: "primary",
          textContent: settings.autoConfirmDemand ? "✈ Hideout" : "Hideout",
          title: settings.autoConfirmDemand
            ? "Direkt ins Hideout reisen – Sofort-TP ist an, eine „In demand“-Rückfrage wird automatisch bestätigt"
            : "Direkt ins Hideout reisen (klickt „Travel to Hideout“ am Angebot)",
          onclick: travelHideout
        }),
        h.url || Number.isInteger(h.tabId)
          ? el("button", { textContent: "Tab", title: "Zum Trade-Tab springen", onclick: jump })
          : null
      )
    );
  });
}

$("#live-auto-confirm").addEventListener("click", async () => {
  const s = await Store.get("settings");
  await saveSetting("autoConfirmDemand", !s.autoConfirmDemand);
  renderLive();
});
$("#live-clear").addEventListener("click", async () => {
  await Store.clearLiveHits();
  renderLive();
});
$("#live-sound-toggle")?.addEventListener("click", async () => {
  const s = await Store.get("settings");
  const next = !s.liveSound;
  await saveSetting("liveSound", next);
  $("#set-sound").checked = next;
  renderLive();
  if (next) previewSound(s.liveSoundId);
});

// ---------- skins ----------
const { SKINS, resolve: resolveSkin } = globalThis.TDSkins;

// Side panel: the tab bar sticks right below the header. The header's height
// changes with the skin, late-loading fonts and the page badge, so keep
// measuring it instead of reading it once.
const headerEl = document.querySelector(".top");
new ResizeObserver(() =>
  document.body.style.setProperty("--panel-top", `${headerEl.offsetHeight}px`)
).observe(headerEl);

function applySkin(id) {
  const skin = resolveSkin(id);
  document.body.dataset.skin = skin;
  const meta = SKINS.find((s) => s.id === skin);
  $("#skin-hint").textContent = meta ? meta.hint : "";
}

$("#set-skin").replaceChildren(
  ...SKINS.map((s) =>
    el("option", { value: s.id, disabled: !s.available, textContent: s.available ? s.name : `${s.name} · bald` })
  )
);

$("#set-skin").addEventListener("change", (e) => {
  applySkin(e.target.value);
  saveSetting("skin", e.target.value);
});

// ---------- settings ----------
const Sounds = globalThis.TDSounds;

function renderSoundOptions(includeSecret, selectedId) {
  const pub = Sounds.list(false);
  const sec = includeSecret ? Sounds.SOUNDS.filter((s) => s.secret) : [];
  const nodes = pub.map((s) => el("option", { value: s.id, textContent: s.name }));
  if (sec.length) {
    const grp = el("optgroup", { label: "🐉 Geheim" });
    sec.forEach((s) => grp.append(el("option", { value: s.id, textContent: s.name })));
    nodes.push(grp);
  }
  $("#set-sound-id").replaceChildren(...nodes);
  $("#set-sound-id").value = Sounds.resolve(selectedId, includeSecret).id;
}

function applyDock(pos) {
  const dock = pos === "left" || pos === "window" ? pos : "right";
  document.body.dataset.dock = dock;
  const btn = $("#panel-collapse");
  if (!btn) return;
  const map = {
    right: ["❯", "Seitenleiste nach rechts einklappen"],
    left: ["❮", "Seitenleiste nach links einklappen"],
    window: ["✕", "Fenster schließen"]
  };
  const [glyph, tip] = map[dock] || map.right;
  btn.textContent = glyph;
  btn.title = tip;
  btn.setAttribute("aria-label", tip);
}

async function renderSettings() {
  const s = await Store.get("settings");
  $("#set-skin").value = resolveSkin(s.skin);
  applySkin(s.skin);
  const dock = s.panelPosition === "left" || s.panelPosition === "window" ? s.panelPosition : "right";
  $("#set-dock").value = dock;
  applyDock(dock);
  $("#set-highlight").checked = s.highlightMods;
  $("#set-ninja").checked = s.ninjaPrices;
  $("#set-instant-only").checked = Boolean(s.forceInstantBuyout);
  $("#set-fuzzy").checked = s.fuzzySearch;
  $("#set-update").checked = s.updateCheck;
  $("#set-notify").checked = s.liveNotifications;
  $("#set-sound").checked = s.liveSound;
  $("#set-upgrade-only").checked = Boolean(s.liveUpgradeOnly);
  if (document.activeElement !== $("#set-upgrade-min")) $("#set-upgrade-min").value = String(s.liveUpgradeMin ?? 5);
  renderSoundOptions(Boolean(s.secretSounds), s.liveSoundId);
  $("#set-volume").value = s.soundVolume;
  const expireEl = $("#set-tracker-expire");
  if (expireEl && document.activeElement !== expireEl) {
    expireEl.value = String(resolveExpireSec(s));
  }
}

const saveSetting = (key, value) => Store.update("settings", (s) => ({ ...s, [key]: value }));
$("#set-upgrade-only").addEventListener("change", (e) => saveSetting("liveUpgradeOnly", e.target.checked));
$("#set-upgrade-min").addEventListener("change", (e) =>
  saveSetting("liveUpgradeMin", Math.min(1000, Math.max(0, Number(e.target.value) || 0)))
);
$("#set-dock").addEventListener("change", async (e) => {
  const pos = e.target.value === "left" || e.target.value === "window" ? e.target.value : "right";
  applyDock(pos);
  await saveSetting("panelPosition", pos);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (pos === "right" || pos === "left") {
    if (tab?.id !== undefined) {
      chrome.tabs.sendMessage(tab.id, { type: "dock-open", position: pos }).catch?.(() => {});
    }
    // If we are inside the overlay already, it simply slides to the new side; otherwise close the old panel/window.
    if (!IS_DOCK) closeThisPanel();
  } else if (pos === "window") {
    if (tab?.id !== undefined) {
      chrome.tabs.sendMessage(tab.id, { type: "dock-close" }).catch?.(() => {});
    }
    chrome.runtime.sendMessage({ type: "detach-panel" })?.catch?.(() => {});
    if (!IS_WINDOW) closeThisPanel();
  }
});
$("#detach-panel").addEventListener("click", async () => {
  applyDock("window");
  await saveSetting("panelPosition", "window");
  $("#set-dock").value = "window";
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== undefined) {
    chrome.tabs.sendMessage(tab.id, { type: "dock-close" }).catch?.(() => {});
  }
  chrome.runtime.sendMessage({ type: "detach-panel" })?.catch?.(() => {});
  if (!IS_WINDOW) closeThisPanel();
});
$("#set-highlight").addEventListener("change", (e) => saveSetting("highlightMods", e.target.checked));
$("#set-ninja").addEventListener("change", (e) => saveSetting("ninjaPrices", e.target.checked));
$("#set-instant-only").addEventListener("change", (e) => saveSetting("forceInstantBuyout", e.target.checked));
$("#set-fuzzy").addEventListener("change", (e) => saveSetting("fuzzySearch", e.target.checked));
$("#set-update").addEventListener("change", async (e) => {
  await saveSetting("updateCheck", e.target.checked);
  if (e.target.checked) await Update.check();
  renderUpdate();
});

$("#set-notify").addEventListener("change", (e) => saveSetting("liveNotifications", e.target.checked));
$("#set-sound").addEventListener("change", (e) => saveSetting("liveSound", e.target.checked));
async function previewSound(id) {
  const errEl = $("#sound-error");
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = "";
  }
  const res = await Sounds.play(id, Number($("#set-volume").value), true);
  if (res && res.ok === false && errEl) {
    errEl.textContent = `Sound konnte nicht abgespielt werden: ${res.error}`;
    errEl.hidden = false;
  }
}

$("#set-sound-id").addEventListener("change", (e) => {
  saveSetting("liveSoundId", e.target.value);
  previewSound(e.target.value);
});
$("#set-sound-test").addEventListener("click", () => previewSound($("#set-sound-id").value));
$("#set-volume").addEventListener("change", (e) => saveSetting("soundVolume", Number(e.target.value)));
const updateExpireSec = async (raw) => {
  const sec = Math.max(0, Math.min(86400, Math.round(Number(raw) || 0)));
  await Store.update("settings", (s) => ({ ...s, trackerExpireSec: sec, trackerExpireMin: 0 }));
  if (sec > 0) await Store.pruneLiveHits(sec);
  renderLive();
};
$("#set-tracker-expire").addEventListener("change", (e) => {
  const sec = Math.max(0, Math.min(86400, Math.round(Number(e.target.value) || 0)));
  e.target.value = String(sec);
  updateExpireSec(sec);
});

// Periodically expire old Tracker entries & refresh relative timestamps ("vor X Sek./Min.").
setInterval(() => renderLive(), 2000);

$("#export").addEventListener("click", async () => {
  const blob = new Blob([JSON.stringify(await Store.exportAll(), null, 2)], { type: "application/json" });
  const a = el("a", {
    href: URL.createObjectURL(blob),
    download: `tradedeck-backup-${new Date().toISOString().slice(0, 10)}.json`
  });
  a.click();
  URL.revokeObjectURL(a.href);
});

$("#import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    await Store.importAll(JSON.parse(await file.text()));
    await Promise.all([renderSearches(), renderSettings()]);
    alert("Sicherung importiert.");
  } catch (err) {
    alert(`Import fehlgeschlagen: ${err.message}`);
  }
  e.target.value = "";
});

$("#reset-app").addEventListener("click", async (e) => {
  const ok = confirm(
    "TradeDeck komplett zurücksetzen?\n\nAlle gespeicherten Suchen, Ordner, Einstellungen und Zwischenspeicher werden gelöscht."
  );
  if (!ok) return;
  await Store.resetAll();
  await Promise.all([renderSearches(), renderSettings(), renderUpdate()]);
  const btn = e.currentTarget;
  btn.textContent = "Zurückgesetzt ✓";
  setTimeout(() => (btn.textContent = "App zurücksetzen"), 2500);
});

// Keep the lists in sync when the trade page changes data while the popup is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.searches || changes.folders || changes.activeLive || changes.activeBuild || changes.priceHistory) {
    renderSearches();
    renderActiveLive();
  }
  if (changes.liveHits) renderLive();
});

// ---------- active tab (side panel follows the tab; popup fallback reads it once) ----------
const VIEW_MODE = new URLSearchParams(location.search).get("view") || "panel";
const IS_PANEL = VIEW_MODE !== "popup";
const IS_WINDOW = VIEW_MODE === "window";
const IS_DOCK = VIEW_MODE === "dock";
document.body.classList.toggle("is-panel", IS_PANEL);
document.body.classList.toggle("is-dock", IS_DOCK);
const closeThisPanel = () => {
  if (typeof chrome !== "undefined" && chrome._collapsePanel) chrome._collapsePanel();
  else if (IS_DOCK) window.parent.postMessage({ type: "td-dock-close" }, "*");
  else window.close();
};
$("#panel-collapse")?.addEventListener("click", closeThisPanel);

// Keep a live port to the service worker while the side panel / detached window is open,
// so clicking the floating logo button (#td-dock-toggle) toggles it closed again.
let panelPort = null;
let panelTabId = null;
let panelWindowId = null;

function announcePanelState() {
  if (!panelPort) return;
  try {
    panelPort.postMessage({
      type: "panel-state",
      view: IS_WINDOW ? "window" : IS_DOCK ? "dock" : "panel",
      tabId: panelTabId,
      windowId: panelWindowId,
      visible: document.visibilityState !== "hidden"
    });
  } catch {
    /* port disconnected */
  }
}

function connectPanelPort() {
  if (!IS_PANEL || panelPort || !chrome.runtime?.connect) return;
  try {
    panelPort = chrome.runtime.connect({ name: "td-panel" });
  } catch {
    return;
  }
  panelPort.onMessage.addListener((msg) => {
    if (msg?.type === "close-panel") closeThisPanel();
    if (msg?.type === "play-live-sound") {
      Store.get("settings")
        .then((s) => {
          if (s.liveSound) Sounds.play(s.liveSoundId, s.soundVolume, Boolean(s.secretSounds));
        })
        .catch(() => {});
    }
  });
  panelPort.onDisconnect.addListener(() => {
    panelPort = null;
    // Reconnect automatically if the service worker restarted while this panel stayed open.
    setTimeout(() => {
      if (document.visibilityState !== "hidden" || IS_WINDOW) connectPanelPort();
    }, 250);
  });
  announcePanelState();
}

if (IS_PANEL) {
  connectPanelPort();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden" && !panelPort) connectPanelPort();
    else announcePanelState();
  });
}

async function refreshActivePage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id !== undefined) {
    panelTabId = tab.id;
    panelWindowId = tab.windowId ?? panelWindowId;
    announcePanelState();
  }
  activePage = tab?.url ? parseUrl(tab.url) : null;

  const badge = $("#page-badge");
  badge.hidden = !activePage;
  if (activePage) {
    badge.className = `badge ${activePage.game}`;
    badge.replaceChildren(
      "Aktuell: ",
      el("b", { textContent: `${GAME_LABEL[activePage.game]} · ${activePage.league}` })
    );
    $("#pob-game").value = activePage.game;
  }

  const canSave = Boolean(activePage?.queryId);
  $("#save-open").hidden = !canSave;
  $("#save-hint").hidden = canSave;
  if (!canSave) closeSaveDialog();
  if (canSave) {
    suggestedName = (tab.title || "").replace(/\s*[-|–].*$/, "");
    suggestedPriceLimit = "";
    suggestedUpgrade = null;
    // Prefer the item name and buyout price filter from the page, if the content script answers.
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: "get-search-name" });
      if (res?.name) suggestedName = res.name;
      if (res?.priceLimit) suggestedPriceLimit = res.priceLimit;
      if (res?.upgrade?.weights?.length) {
        suggestedUpgrade = res.upgrade;
        // Searches saved before upgrade searches existed learn their weights here.
        const url = activePage.canonical;
        const searches = await Store.get("searches");
        if (searches.some((s) => s.url === url && !s.upgrade)) {
          await Store.update("searches", (list) =>
            list.map((s) => (s.url === url && !s.upgrade ? { ...s, upgrade: { ...res.upgrade, current: null, pct: 10 } } : s))
          );
          renderSearches();
        }
      }
    } catch {
      /* page not ready or content script missing – keep the title */
    }
  }
}

if (IS_PANEL) {
  // The side panel stays open while you browse: follow tab switches and navigations.
  chrome.tabs.onActivated?.addListener(refreshActivePage);
  chrome.tabs.onUpdated?.addListener((_id, info, tab) => {
    if (tab.active && (info.url || info.status === "complete")) refreshActivePage();
  });
}

// ---------- updates (lib/update.js) ----------
// The extension cannot install updates itself: it shows the new release, a
// download link and a button that reloads the extension after the files were
// replaced (new ZIP unpacked over the old folder, or `git pull`).
const Update = globalThis.TDUpdate;

// Release notes come as Markdown from CHANGELOG.md: show headings and bullets as text.
function renderNotes(md) {
  const box = $("#update-notes");
  box.replaceChildren();
  let ul = null;
  md.split(/\r?\n/).forEach((line) => {
    const t = line.trim();
    if (!t) return;
    if (t.startsWith("#")) {
      ul = null;
      return box.append(el("div", { className: "notes-head", textContent: t.replace(/^#+\s*/, "") }));
    }
    if (/^[-*]\s/.test(t)) {
      if (!ul) box.append((ul = el("ul")));
      return ul.append(el("li", { textContent: t.replace(/^[-*]\s+/, "") }));
    }
    ul = null;
    box.append(el("p", { textContent: t }));
  });
}

async function renderUpdate() {
  const [u, settings, { updateDismissed }] = await Promise.all([
    Update.state(),
    Store.get("settings"),
    chrome.storage.local.get("updateDismissed")
  ]);
  const show = settings.updateCheck && u.available && updateDismissed !== u.latest.version;
  $("#update").hidden = !show;
  if (u.available) {
    $("#update-title").textContent = `Update verfügbar: v${u.latest.version} (du hast v${u.current})`;
    renderNotes(u.latest.notes || "Siehe vollständiges Changelog auf GitHub.");
    $("#update-notes").append(
      el("a", {
        href: Update.CHANGELOG,
        target: "_blank",
        rel: "noopener",
        textContent: "Alle Änderungen (Changelog) ↗",
        style: "display:inline-block;margin-top:4px;font-size:12px"
      })
    );
    $("#update-download").textContent = u.latest.zipUrl ? "ZIP herunterladen" : "Release öffnen";
  }

  const checked = u.checkedAt ? `zuletzt geprüft ${fmtDate(u.checkedAt)}` : "noch nicht geprüft";
  $("#update-status").textContent = u.error
    ? `Installiert: v${u.current} · Prüfung fehlgeschlagen: ${u.error}`
    : u.available
      ? `Installiert: v${u.current} · neu: v${u.latest.version} · ${checked}`
      : `Installiert: v${u.current} · aktuell · ${checked}`;
}

$("#update-download").addEventListener("click", async () => {
  const { latest } = await Update.state();
  chrome.tabs.create({ url: latest?.zipUrl || latest?.pageUrl || Update.RELEASES });
});
$("#update-dismiss").addEventListener("click", async () => {
  const { latest } = await Update.state();
  await chrome.storage.local.set({ updateDismissed: latest?.version });
  renderUpdate();
});
// ---------- update helper (native messaging host "de.tradedeck.updater") ----------
// A small script on this computer that runs `git pull` in the extension folder
// (or downloads and unpacks the release ZIP over it). Without it everything
// stays manual.
const HELPER = "de.tradedeck.updater";
let helper = null; // { version, method: "git" | "zip", dir } once it answers

async function pingHelper() {
  let helperError = "";
  try {
    const res = await chrome.runtime.sendNativeMessage(HELPER, { cmd: "ping" });
    helper = res?.ok ? res : null;
    if (!helper) helperError = res?.error || "keine Antwort";
  } catch (err) {
    helper = null; // not installed or not startable
    helperError = String(err?.message || err);
  }
  const s = await Store.get("settings");
  $("#set-autoinstall").checked = Boolean(s.autoInstall);
  $("#set-autoinstall").disabled = !helper;
  if (helper) {
    $("#helper-status").replaceChildren(
      `Update-Helfer v${helper.version || "1"} verbunden ✓ · ${helper.method === "git" ? "git pull" : "ZIP entpacken"} in ${helper.dir} `,
      el("button", {
        type: "button",
        className: "ghost tiny",
        textContent: "↻ Prüfen",
        onclick: () => pingHelper()
      })
    );
  } else {
    // Not set up yet: show the one-time command with this extension's ID.
    const windows = /win/i.test(navigator.userAgentData?.platform || navigator.platform || "");
    const cmd = windows
      ? `powershell -ExecutionPolicy Bypass -File tools\\updater\\install.ps1 -Id ${chrome.runtime.id}`
      : `sh tools/updater/install.sh --id ${chrome.runtime.id}`;
    $("#helper-status").replaceChildren(
      windows
        ? "Update-Helfer nicht eingerichtet (kein Python nötig). Einmalig in PowerShell/CMD im TradeDeck-Ordner ausführen:"
        : "Update-Helfer nicht eingerichtet. Einmalig im Terminal im TradeDeck-Ordner ausführen:",
      el("code", { className: "helper-cmd", textContent: cmd }),
      el(
        "span",
        { className: "helper-actions", style: "display:inline-flex;gap:6px;flex-wrap:wrap" },
        el("button", {
          type: "button",
          className: "ghost tiny",
          textContent: "Kopieren",
          onclick: async (e) => {
            const btn = e.currentTarget;
            const ok = await copyText(cmd);
            btn.textContent = ok ? "Kopiert ✓" : "Bitte markieren + Strg+C";
            if (!ok) {
              // Last resort: select the command so the user can copy it by hand.
              const code = btn.closest("#helper-status")?.querySelector(".helper-cmd");
              if (code) getSelection().selectAllChildren(code);
            }
            setTimeout(() => (btn.textContent = "Kopieren"), 2500);
          }
        }),
        el("button", {
          type: "button",
          className: "ghost tiny",
          textContent: "↻ Verbindung prüfen",
          onclick: async (e) => {
            e.target.disabled = true;
            e.target.textContent = "Prüfe …";
            await pingHelper();
          }
        })
      ),
      // What the browser said – helps when it is set up but still does not answer.
      helperError && !/not found/i.test(helperError)
        ? el("span", { className: "helper-error", textContent: `Browser meldet: ${helperError}` })
        : ""
    );
  }
  $("#update-auto").hidden = !helper;
  $("#update-manual").hidden = Boolean(helper);
  $("#update-howto").hidden = Boolean(helper);
}

/**
 * Copy text to the clipboard. The async Clipboard API can fail (docked iframe
 * without clipboard permission, document not focused), so fall back to the
 * classic hidden-textarea + execCommand("copy") route. Returns true on success.
 */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* fall through to the legacy route */
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

async function installUpdate() {
  const { latest } = await Update.state();
  if (!helper || !latest) return;
  const steps = $("#update-progress");
  steps.hidden = false;
  steps.replaceChildren();
  const step = (text) => steps.append(el("li", { textContent: text }));
  $("#update-install").disabled = true;
  step(helper.method === "git" ? "git pull im Erweiterungsordner …" : `Lade ${latest.zipUrl?.split("/").pop() || "ZIP"} …`);
  try {
    const res = await chrome.runtime.sendNativeMessage(HELPER, { cmd: "update", version: latest.version, zipUrl: latest.zipUrl });
    if (!res?.ok) throw new Error(res?.error || "unbekannter Fehler");
    const logs = Array.isArray(res.log) ? res.log : res.log ? [String(res.log)] : [];
    logs.forEach(step);
    step(`v${latest.version} installiert · lade TradeDeck neu …`);
    setTimeout(() => chrome.runtime.reload(), 1200);
  } catch (err) {
    step(`Fehlgeschlagen: ${err.message}. Update bitte von Hand installieren.`);
    $("#update-install").disabled = false;
    $("#update-manual").hidden = false;
  }
}

$("#update-install").addEventListener("click", installUpdate);
$("#set-autoinstall").addEventListener("change", (e) => saveSetting("autoInstall", e.target.checked));

const reloadExtension = () => chrome.runtime.reload();
$("#update-reload").addEventListener("click", reloadExtension);
$("#update-reload-2").addEventListener("click", reloadExtension);
$("#update-check").addEventListener("click", async (e) => {
  e.target.disabled = true;
  $("#update-status").textContent = "Prüfe GitHub …";
  await Update.check({ force: true });
  await chrome.storage.local.remove?.("updateDismissed");
  e.target.disabled = false;
  renderUpdate();
});

function applyTradeBackground(url) {
  const clean =
    typeof url === "string" &&
    /^https:\/\/([a-z0-9-]+\.)?(poecdn\.com|pathofexile2?\.com)\//i.test(url)
      ? url.replace(/["'()\\\r\n]/g, "")
      : "";
  document.documentElement.style.setProperty("--trade-bg", clean ? `url("${clean}")` : "none");
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.update) renderUpdate();
  if (area === "local" && changes.tradeBgUrl) applyTradeBackground(changes.tradeBgUrl.newValue);
  if (area === "local" && changes.settings) renderSettings();
});

// ---------- boot ----------
(async () => {
  const verEl = $("#app-ver");
  if (verEl) verEl.textContent = `v${Update.current()}`;
  chrome.storage.local
    .get("tradeBgUrl")
    .then(({ tradeBgUrl }) => applyTradeBackground(tradeBgUrl))
    .catch(() => {});
  await refreshActivePage();
  await Promise.all([renderSearches(), renderActiveLive(), renderLive(), renderSettings()]);
  const { updateCheck } = await Store.get("settings");
  if (updateCheck) await Update.check(); // cached: asks GitHub at most every 6 hours
  await pingHelper();
  renderUpdate();
})();
