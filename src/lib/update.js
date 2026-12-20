/*
 * PoE TradeDeck – update check against GitHub releases.
 * An unpacked extension cannot replace its own files, so this only finds out
 * whether a newer release exists and remembers it in chrome.storage.local
 * ("update"). The side panel shows the notice, the service worker sets the
 * badge on the toolbar icon. Classic script (globalThis), like storage.js.
 */
(() => {
  const REPO = "Trashbitgameboy/PoE-TradeDeck";
  const API = `https://api.github.com/repos/${REPO}/releases/latest`;
  const RELEASES = `https://github.com/${REPO}/releases`;
  const LATEST_PAGE = `${RELEASES}/latest`;
  const CHANGELOG = `https://github.com/${REPO}/blob/main/CHANGELOG.md`;
  const MAX_AGE = 6 * 3600e3; // ask GitHub at most every 6 hours (limit: 60 requests/hour without login)

  // "v0.10.0" > "0.9.3": compare numerically, part by part.
  function compare(a, b) {
    const pa = String(a).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    const pb = String(b).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return Math.sign(d);
    }
    return 0;
  }

  const current = () => chrome.runtime.getManifest().version;

  async function state() {
    const { update } = await chrome.storage.local.get("update");
    const s = update || { checkedAt: 0, latest: null, error: null };
    return { ...s, current: current(), available: Boolean(s.latest && compare(s.latest.version, current()) > 0) };
  }

  // Fallback when api.github.com is rate-limited (HTTP 403/429): github.com/releases/latest
  // redirects to /releases/tag/vX.Y.Z without API rate limits.
  async function checkViaRedirect() {
    const res = await fetch(LATEST_PAGE, { redirect: "follow" });
    if (!res.ok) throw new Error(`GitHub antwortet mit HTTP ${res.status}.`);
    const m = String(res.url || "").match(/\/releases\/tag\/v?([^/?#]+)/i);
    if (!m) throw new Error("Release-Version konnte nicht erkannt werden.");
    const version = m[1];
    return {
      version,
      name: `PoE TradeDeck v${version}`,
      notes: "",
      publishedAt: null,
      pageUrl: res.url,
      zipUrl: `${RELEASES}/download/v${version}/poe-tradedeck-${version}.zip`
    };
  }

  // Ask GitHub for the latest release; cached for MAX_AGE unless force is set.
  async function check({ force = false } = {}) {
    const prev = await state();
    if (!force && Date.now() - prev.checkedAt < MAX_AGE) return prev;
    let next;
    try {
      const res = await fetch(API, { headers: { Accept: "application/vnd.github+json" } });
      let latest;
      if (res.status === 403 || res.status === 429) {
        latest = await checkViaRedirect();
      } else if (!res.ok) {
        throw new Error(res.status === 404 ? "Noch kein Release vorhanden." : `GitHub antwortet mit HTTP ${res.status}.`);
      } else {
        const r = await res.json();
        const zip = (r.assets || []).find((a) => /\.zip$/i.test(a.name));
        latest = {
          version: String(r.tag_name || "").replace(/^v/, ""),
          name: r.name || r.tag_name,
          notes: r.body || "",
          publishedAt: r.published_at,
          pageUrl: r.html_url || RELEASES,
          zipUrl: zip?.browser_download_url || null
        };
      }
      next = { checkedAt: Date.now(), error: null, latest };
    } catch (err) {
      // Keep the last known release, remember the error for the settings tab.
      next = { checkedAt: Date.now(), latest: prev.latest, error: String(err.message || err) };
    }
    await chrome.storage.local.set({ update: next });
    return state();
  }

  globalThis.TDUpdate = { REPO, RELEASES, CHANGELOG, compare, current, state, check };
})();
