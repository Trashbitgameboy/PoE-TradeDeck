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

const gameTag = (game) => el("span", { className: `tag ${game}`, textContent: GAME_LABEL[game] || "?" });

// ---------- tabs ----------
document.querySelectorAll(".tabs button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b === btn));
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `tab-${btn.dataset.tab}`));
  })
);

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
  chrome.windows.create({ url, type: "popup", width: 600, height: 680 });
}
$("#folder-new").addEventListener("click", () => openFolderDialog());

// "PoB importieren" sits next to "+ Neuer Ordner" and opens the import box below.
$("#pob-toggle").addEventListener("click", () => ($("#pob").open = !$("#pob").open));
$("#pob").addEventListener("toggle", () => {
  $("#pob-toggle").setAttribute("aria-expanded", $("#pob").open);
  if ($("#pob").open) $("#pob-input").focus();
});

// ---------- saved searches ----------
async function renderSearches() {
  const [all, folders] = await Promise.all([Store.get("searches"), Store.get("folders")]);
  const list = all;
  const box = $("#search-list");
  box.replaceChildren();
  const meta = new Map(folders.map((f) => [f.name, f]));

  if (!list.length && !folders.length) return box.append(empty("Noch keine gespeicherten Suchen."));

  const groups = new Map(folders.map((f) => [f.name, []]));
  list.forEach((s) => groups.set(s.folder || "", [...(groups.get(s.folder || "") || []), s]));
  [...groups.keys()]
    .sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)))
    .forEach((folder) => {
      const items = groups.get(folder);
      const asc = meta.get(folder)?.asc || null;
      const head = el("div", { className: "folder" });
      if (folder) {
        head.append(
          el(
            "button",
            { type: "button", className: "asc-btn", title: "Ordner bearbeiten", onclick: () => openFolderDialog(folder) },
            Asc.icon(asc)
          )
        );
      }
      head.append(el("span", { textContent: `${folder || "Ohne Ordner"} (${items.length})` }));
      if (folder && !items.length) {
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
      box.append(head);
      if (folder && !items.length) box.append(el("p", { className: "hint small folder-empty", textContent: "Leer. Beim Speichern einer Suche diesen Ordner wählen." }));
      items.forEach((s) => {
        const open = (live) => chrome.tabs.create({ url: live ? `${s.url}/live` : s.url });
        box.append(
          el(
            "div",
            { className: "item" },
            gameTag(s.game),
            el(
              "div",
              { className: "main" },
              el("div", { className: "title", textContent: s.name, title: s.url }),
              el("div", { className: "sub", textContent: s.league || "" })
            ),
            el("button", { textContent: "Öffnen", onclick: () => open(false) }),
            s.url.includes("?q=")
              ? null
              : el("button", { textContent: "Live", title: "Als Live-Search öffnen", onclick: () => open(true) }),
            el("button", {
              className: "del",
              textContent: "✕",
              title: "Löschen",
              onclick: async () => {
                await Store.removeSearch(s.id);
                renderSearches();
              }
            })
          )
        );
      });
    });
}


// ---------- "★ Aktuelle Suche speichern": choose a folder ----------
let suggestedName = "";

const currentSearch = () => ({
  name: $("#save-name").value.trim() || suggestedName || "Suche",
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

async function tradeStats(game) {
  const key = `tradeStats:${game}`;
  const cached = (await chrome.storage.local.get(key))[key];
  if (cached && Date.now() - cached.fetchedAt < 24 * 3600e3) return cached.data;
  const res = await fetch(Pob.STATS_URL[game], { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Trade-Stats HTTP ${res.status}`);
  const data = await res.json();
  await chrome.storage.local.set({ [key]: { fetchedAt: Date.now(), data } });
  return data;
}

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

async function renderSettings() {
  const s = await Store.get("settings");
  $("#set-skin").value = resolveSkin(s.skin);
  applySkin(s.skin);
  $("#set-highlight").checked = s.highlightMods;
  $("#set-ninja").checked = s.ninjaPrices;
  $("#set-fuzzy").checked = s.fuzzySearch;
  $("#set-update").checked = s.updateCheck;
  $("#set-terms").value = (s.highlightTerms || []).join("\n");
  $("#set-notify").checked = s.liveNotifications;
  $("#set-sound").checked = s.liveSound;
  renderSoundOptions(Boolean(s.secretSounds), s.liveSoundId);
  $("#set-volume").value = s.soundVolume;
}

const saveSetting = (key, value) => Store.update("settings", (s) => ({ ...s, [key]: value }));
$("#set-highlight").addEventListener("change", (e) => saveSetting("highlightMods", e.target.checked));
$("#set-ninja").addEventListener("change", (e) => saveSetting("ninjaPrices", e.target.checked));
$("#set-fuzzy").addEventListener("change", (e) => saveSetting("fuzzySearch", e.target.checked));
$("#set-update").addEventListener("change", async (e) => {
  await saveSetting("updateCheck", e.target.checked);
  if (e.target.checked) await Update.check();
  renderUpdate();
});
$("#set-terms").addEventListener("change", (e) =>
  saveSetting(
    "highlightTerms",
    e.target.value
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean)
  )
);
$("#set-notify").addEventListener("change", (e) => saveSetting("liveNotifications", e.target.checked));
$("#set-sound").addEventListener("change", (e) => saveSetting("liveSound", e.target.checked));
$("#set-sound-id").addEventListener("change", (e) => {
  saveSetting("liveSoundId", e.target.value);
  Sounds.play(e.target.value, Number($("#set-volume").value));
});
$("#set-sound-test").addEventListener("click", () =>
  Sounds.play($("#set-sound-id").value, Number($("#set-volume").value))
);
$("#set-volume").addEventListener("change", (e) => saveSetting("soundVolume", Number(e.target.value)));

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
  if (changes.searches || changes.folders) renderSearches();
});

// ---------- active tab (side panel follows the tab; popup fallback reads it once) ----------
const IS_PANEL = new URLSearchParams(location.search).get("view") !== "popup";
document.body.classList.toggle("is-panel", IS_PANEL);

async function refreshActivePage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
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
    // Prefer the item name from the page's search bar, if the content script answers.
    try {
      const res = await chrome.tabs.sendMessage(tab.id, { type: "get-search-name" });
      if (res?.name) suggestedName = res.name;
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
            await navigator.clipboard.writeText(cmd);
            e.target.textContent = "Kopiert ✓";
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
    (res.log || []).forEach(step);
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

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.update) renderUpdate();
});

// ---------- boot ----------
(async () => {
  const verEl = $("#app-ver");
  if (verEl) verEl.textContent = `v${Update.current()}`;
  await refreshActivePage();
  await Promise.all([renderSearches(), renderSettings()]);
  const { updateCheck } = await Store.get("settings");
  if (updateCheck) await Update.check(); // cached: asks GitHub at most every 6 hours
  await pingHelper();
  renderUpdate();
})();
