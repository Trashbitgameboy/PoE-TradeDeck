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
    if (Asc.find(picked)?.name === editName) autoName = editName; // name came from the picture
    $("#dlg-title").textContent = "Ordner bearbeiten";
    $("#dlg-save").textContent = "Speichern";
    document.title = `TradeDeck – ${editName}`;
  }
  preview();
  drawGrid();
  $("#dlg-name").focus();
})();
