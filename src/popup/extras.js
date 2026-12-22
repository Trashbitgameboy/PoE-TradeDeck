/*
 * PoE TradeDeck – side panel: price history, shopping list per build, folder sharing.
 * Loaded before popup.js; uses its helpers (el, renderSearches, copyText) only when called.
 */
(() => {
  const Store = globalThis.TDStore;
  const Share = globalThis.TDShare;
  const byId = (id) => document.getElementById(id);
  const CURRENCIES = ["div", "ex", "c"];
  const openShops = new Set();

  const node = (tag, props = {}, ...children) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children.filter(Boolean));
    return n;
  };
  const dayText = (day) => `${day.slice(8, 10)}.${day.slice(5, 7)}.`;

  /** "Günstigstes: 5 div · 15.12.: 8 div" under a saved search, or null. */
  function priceLine(history) {
    const last = history?.[history.length - 1];
    if (!last) return null;
    const first = history.find((h) => h.cur === last.cur);
    const moved = first && first !== last && first.v !== last.v;
    return node("div", {
      className: `sub price-history${moved ? (last.v < first.v ? " is-down" : " is-up") : ""}`,
      textContent: `Günstigstes: ${last.label}${moved ? ` ${last.v < first.v ? "▼" : "▲"} ${dayText(first.day)}: ${first.label}` : ""}`,
      title: `Günstigstes gesehenes Angebot je Tag (nur wenn du die Suche offen hattest):\n${history
        .slice(-10)
        .map((h) => `${dayText(h.day)}  ${h.label}`)
        .join("\n")}`
    });
  }

  const shopSlots = (build) => (build?.items || []).filter((it) => !/^(flask|charm)/i.test(it.slot));

  function shopButton(folder, meta) {
    const slots = shopSlots(meta.build);
    const done = slots.filter((it) => meta.shop?.[it.slot]?.done).length;
    return node("button", {
      type: "button",
      className: `ghost tiny${openShops.has(folder) ? " is-on" : ""}`,
      textContent: `🛒 ${done}/${slots.length}`,
      title: "Einkaufsliste: Budget je Slot und was du schon gekauft hast",
      onclick: () => {
        if (openShops.has(folder)) openShops.delete(folder);
        else openShops.add(folder);
        globalThis.renderSearches();
      }
    });
  }

  function sumText(entries) {
    const sums = {};
    for (const e of entries) if (e.budget > 0) sums[e.cur || "div"] = (sums[e.cur || "div"] || 0) + e.budget;
    const parts = CURRENCIES.filter((c) => sums[c]).map((c) => `${(Math.round(sums[c] * 100) / 100).toLocaleString("de-DE")} ${c}`);
    return parts.join(" + ") || "–";
  }

  function shopPanel(folder, meta) {
    if (!meta?.build || !openShops.has(folder)) return null;
    const slots = shopSlots(meta.build);
    const entry = (slot) => meta.shop?.[slot] || {};
    const save = (slot, patch) => Store.setShop(folder, slot, patch);
    const rows = slots.map((it) => {
      const e = entry(it.slot);
      const label = `${it.slotLabel || it.slot}: ${it.name}`;
      const done = node("input", { type: "checkbox", checked: Boolean(e.done), ariaLabel: `${label} gekauft` });
      done.onchange = () => save(it.slot, { done: done.checked });
      const budget = node("input", {
        type: "number",
        min: "0",
        step: "any",
        value: e.budget > 0 ? String(e.budget) : "",
        placeholder: "Budget",
        ariaLabel: `Budget für ${label}`
      });
      budget.onchange = () => save(it.slot, { budget: Math.max(0, Number(budget.value) || 0) });
      const cur = node("select", { ariaLabel: `Währung für ${label}` }, ...CURRENCIES.map((c) => node("option", { value: c, textContent: c })));
      cur.value = e.cur || "div";
      cur.onchange = () => save(it.slot, { cur: cur.value });
      return node(
        "div",
        { className: `shop-row${e.done ? " is-done" : ""}` },
        done,
        node("span", { className: "shop-name", textContent: label, title: label }),
        budget,
        cur
      );
    });
    const open = slots.filter((it) => !entry(it.slot).done).map((it) => entry(it.slot));
    const all = slots.map((it) => entry(it.slot));
    return node(
      "div",
      { className: "shop" },
      ...rows,
      node("div", { className: "shop-sum", textContent: `Noch offen: ${sumText(open)} · Gesamt: ${sumText(all)}` })
    );
  }

  // ---------- share / import a folder ----------
  const shareStatus = (msg) => (byId("share-status").textContent = msg);

  function shareButton(folder, meta, searches) {
    return node("button", {
      type: "button",
      className: "icon-act",
      textContent: "⇪",
      title: "Ordner teilen: Suchen und Build als Code kopieren",
      onclick: async () => {
        byId("share").open = true;
        try {
          const code = await Share.encode(folder, meta, searches);
          byId("share-input").value = code;
          shareStatus(
            (await globalThis.copyText(code))
              ? `Code für „${folder}“ kopiert (${searches.length} Suchen${meta?.build ? " + Build" : ""}).`
              : "Kopieren ging nicht: Code unten markieren und kopieren."
          );
        } catch (err) {
          shareStatus(err.message);
        }
      }
    });
  }

  async function importFolder(code) {
    const data = await Share.decode(code);
    const [folders, searches] = await Promise.all([Store.get("folders"), Store.get("searches")]);
    const taken = new Set([...folders.map((f) => f.name), ...searches.map((s) => s.folder)]);
    let name = data.folder;
    for (let i = 2; taken.has(name); i++) name = `${data.folder.slice(0, 35)} (${i})`;
    await Store.setFolder(name, data.asc);
    if (data.build) await Store.setFolderBuild(name, data.build);
    // addSearch puts new entries first, so add them back to front.
    for (const s of [...data.searches].reverse()) await Store.addSearch({ ...s, folder: name });
    return { name, count: data.searches.length, build: Boolean(data.build) };
  }

  byId("share-toggle").addEventListener("click", () => {
    byId("share").open = !byId("share").open;
    if (byId("share").open) byId("share-input").focus();
  });
  byId("share-load").addEventListener("click", async () => {
    try {
      const res = await importFolder(byId("share-input").value);
      byId("share-input").value = "";
      shareStatus(`„${res.name}“ importiert: ${res.count} Suchen${res.build ? " + Build" : ""}.`);
      globalThis.renderSearches();
    } catch (err) {
      shareStatus(err.message);
    }
  });

  globalThis.TDExtras = { priceLine, shopButton, shopPanel, shareButton, importFolder };
})();
