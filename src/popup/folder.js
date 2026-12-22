/* PoE TradeDeck – window for creating or editing a folder (name + ascendancy portrait). */
const Store = globalThis.TDStore;
const Asc = globalThis.TDAsc;
const $ = (sel) => document.querySelector(sel);

const editName = new URLSearchParams(location.search).get("edit"); // null = new folder
let picked = null; // { game, id } | null
let game = "poe1";

// The name follows the picked class/ascendancy until the user types their own.
let autoName = "";
function followName() {
  const input = $("#dlg-name");
  const current = input.value.trim();
  if (current && current !== autoName) return; // own name: keep it
  autoName = Asc.find(picked)?.name || "";
  input.value = autoName;
  $("#dlg-error").textContent = "";
}

function preview() {
  $("#dlg-preview").replaceChildren(Asc.icon(picked, 64));
}

function option(asc, label, title, base = false) {
  const on = asc ? picked?.game === asc.game && picked.id === asc.id : !picked;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `asc-opt${on ? " on" : ""}${base ? " base" : ""}`;
  btn.title = title;
  btn.append(Asc.icon(asc, 76), Object.assign(document.createElement("small"), { textContent: label }));
  btn.onclick = () => {
    picked = asc;
    if (base) openCls = asc.id; // a class opens its ascendancies
    if (!asc) openCls = null;
    followName();
    drawGrid();
    preview();
  };
  btn.ondblclick = save; // pick and save in one go
  return btn;
}

// Step 1: base classes. Step 2: a click on a class shows its ascendancies above them.
let openCls = null;

function drawGrid() {
  document.querySelectorAll(".asc-games button").forEach((b) => b.classList.toggle("on", b.dataset.game === game));
  const list = Asc.LIST[game];
  const classes = list.filter((a) => a.base);
  const ascs = list.filter((a) => !a.base && a.cls === openCls);

  const grid = document.createElement("div");
  grid.className = "asc-grid big";
  grid.append(
    ...classes.map((c) => {
      const btn = option({ game, id: c.id }, c.name, `${c.name} – Ascendancys anzeigen`, true);
      btn.classList.toggle("open", c.id === openCls);
      return btn;
    }),
    option(null, "Kein Bild", "Ohne Bild") // last
  );

  const sub = document.createElement("div");
  sub.className = "asc-sub";
  if (openCls) {
    sub.append(
      Object.assign(document.createElement("div"), {
        className: "asc-sub-head",
        textContent: ascs.length ? `Ascendancys · ${openCls}` : `${openCls} hat noch keine Ascendancys`
      })
    );
    if (ascs.length) {
      const row = document.createElement("div");
      row.className = "asc-grid big";
      row.append(...ascs.map((a) => option({ game, id: a.id }, a.name, `${a.name} (${a.cls})`)));
      sub.append(row);
    }
  } else {
    sub.append(Object.assign(document.createElement("p"), { className: "hint small", textContent: "Klasse unten wählen, um hier ihre Ascendancys zu sehen." }));
  }
  $("#dlg-grid").replaceChildren(sub, grid); // ascendancies above the classes
}

document.querySelectorAll(".asc-games button").forEach((b) =>
  b.addEventListener("click", () => {
    game = b.dataset.game;
    openCls = null;
    drawGrid();
  })
);

// ---------- linked build ----------
const Pob = globalThis.TDPob;
const Build = globalThis.TDBuild;
let build; // undefined = unchanged, null = removed, object = (re)loaded

function buildText(b) {
  const sum = Build.summary(b.stats);
  const bits = [b.title.replace(/^PoB:\s*/, "")];
  if (sum.dps !== null) bits.push(`${Build.short(sum.dps)} DPS`);
  if (sum.ehp !== null) bits.push(`${Build.short(sum.ehp)} EHP`);
  else if (sum.life !== null) bits.push(`${Build.short(sum.life)} Leben`);
  bits.push(`${b.items.length} Items`);
  return bits.join(" · ");
}

function showBuild(b) {
  $("#dlg-build-info").hidden = !b;
  $("#dlg-build-active-row").hidden = !b;
  $("#dlg-build-text").textContent = b ? buildText(b) : "";
  if (b && !Object.keys(b.stats || {}).length) {
    $("#dlg-build-status").textContent = "Der Code enthält keine berechneten Werte (DPS/EHP). Vergleiche laufen dann nur über die Item-Werte.";
  }
}

async function loadBuild() {
  const src = $("#dlg-build-src").value.trim();
  const status = $("#dlg-build-status");
  status.textContent = "Lade Build …";
  $("#dlg-build-load").disabled = true;
  try {
    const code = await Pob.resolveCode(src);
    const b = Pob.parseBuild(await Pob.decodeCode(code));
    if (!b.items.length) throw new Error("Im Build sind keine ausgerüsteten Items.");
    build = {
      source: /^https?:\/\//i.test(src) ? src : "",
      code: /^https?:\/\//i.test(src) ? "" : code,
      game: b.game,
      title: b.title,
      level: b.level,
      ascendancy: b.ascendancy,
      className: b.className,
      stats: b.stats,
      items: b.items,
      loadedAt: Date.now()
    };
    status.textContent = "";
    showBuild(build);
    // No picture yet: take the build's ascendancy (else its class).
    if (!picked) {
      const pick = (n) => n && (Asc.LIST[b.game] || []).find((a) => a.name === n || a.id === n);
      const entry = pick(b.ascendancy) || pick(b.className);
      if (entry) {
        picked = { game: b.game, id: entry.id };
        game = b.game;
        openCls = Asc.find(picked)?.cls || null;
        followName();
        drawGrid();
        preview();
      }
    }
  } catch (err) {
    status.textContent = err.message;
  } finally {
    $("#dlg-build-load").disabled = false;
  }
}

$("#dlg-build-load").addEventListener("click", loadBuild);
$("#dlg-build-src").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.stopPropagation();
    loadBuild();
  }
});
$("#dlg-build-clear").addEventListener("click", () => {
  build = null;
  showBuild(null);
  $("#dlg-build-status").textContent = "Build wird beim Speichern entfernt.";
});

async function save() {
  const name = $("#dlg-name").value.trim();
  if (!name) {
    $("#dlg-error").textContent = "Bitte einen Namen eingeben.";
    return $("#dlg-name").focus();
  }
  const [folders, searches] = await Promise.all([Store.get("folders"), Store.get("searches")]);
  const taken = name !== editName && (folders.some((f) => f.name === name) || searches.some((s) => s.folder === name));
  if (taken) {
    $("#dlg-error").textContent = `Einen Ordner „${name}“ gibt es schon.`;
    return $("#dlg-name").focus();
  }
  if (editName && editName !== name) await Store.renameFolder(editName, name);
  await Store.setFolder(name, picked);
  if (build !== undefined) await Store.setFolderBuild(name, build);
  if (build && $("#dlg-build-active").checked) await Store.set("activeBuild", name);
  else if (build === null && (await Store.get("activeBuild")) === name) await Store.set("activeBuild", null);
  // Opened from "Aktuelle Suche speichern" → put that search into the new folder.
  if (new URLSearchParams(location.search).get("save")) {
    const { pendingSave } = await chrome.storage.local.get("pendingSave");
    if (pendingSave) await Store.addSearch({ ...pendingSave, folder: name });
    await chrome.storage.local.remove("pendingSave");
  }
  window.close();
}

$("#dlg-save").addEventListener("click", save);
$("#dlg-cancel").addEventListener("click", () => window.close());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") window.close();
  if (e.key === "Enter" && e.target === $("#dlg-name")) save();
});
$("#dlg-name").addEventListener("input", () => ($("#dlg-error").textContent = ""));

(async () => {
  const settings = await Store.get("settings");
  if (new URLSearchParams(location.search).get("save")) {
    $("#dlg-save").textContent = "Anlegen & Suche speichern";
  }
  document.body.dataset.skin = globalThis.TDSkins.resolve(settings.skin);
  if (editName) {
    const meta = (await Store.get("folders")).find((f) => f.name === editName);
    picked = meta?.asc || null;
    game = picked?.game || "poe1";
    openCls = Asc.find(picked)?.cls || null;
    $("#dlg-name").value = editName;
    if (meta?.build) {
      $("#dlg-build-src").value = meta.build.source || "";
      showBuild(meta.build);
      $("#dlg-build-active").checked = (await Store.get("activeBuild")) === editName;
      $("#dlg-build-load").textContent = meta.build.source ? "Neu laden" : "Laden";
    }
    if (Asc.find(picked)?.name === editName) autoName = editName; // name came from the picture
    $("#dlg-title").textContent = "Ordner bearbeiten";
    $("#dlg-save").textContent = "Speichern";
    document.title = `TradeDeck – ${editName}`;
  }
  preview();
  drawGrid();
  $("#dlg-name").focus();
})();
