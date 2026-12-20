/* PoE TradeDeck – MV3 offscreen audio runner for background Live-Tracker alerts. */
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== "offscreen" || msg?.type !== "play-sound") return;
  Promise.resolve(globalThis.TDSounds?.play(msg.soundId, msg.volume, Boolean(msg.includeSecret)))
    .then((res) => sendResponse(res || { ok: true }))
    .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});
