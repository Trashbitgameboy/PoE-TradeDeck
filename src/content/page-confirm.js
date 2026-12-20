/*
 * PoE TradeDeck – runs in the trade page's own JavaScript world (manifest "world": "MAIN"),
 * because a content script cannot answer the page's confirm() dialogs.
 *
 * "In-Demand-Teleport immer bestätigen" in the Live-Tracker: when you press "Hideout" there,
 * the content script sets data-td-auto-confirm="<expiry, ms since epoch>" on <html> for a few
 * seconds. Until it expires, a confirm() of the site ("this item is in demand – travel
 * anyway?") answers yes without showing the dialog. Outside that window nothing changes.
 */
(() => {
  const original = window.confirm;
  const root = document.documentElement;
  window.confirm = function (message) {
    if (Number(root.dataset.tdAutoConfirm || 0) > Date.now()) {
      root.dataset.tdAutoConfirmed = String(message ?? "");
      return true;
    }
    return original.apply(this, arguments);
  };
})();
