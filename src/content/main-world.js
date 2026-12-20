/*
 * Runs in the page's own JavaScript world (manifest: "world": "MAIN").
 * The trade site copies whisper messages to the clipboard; isolated content
 * scripts cannot see navigator.clipboard calls, so we observe them here and
 * forward whisper texts via window.postMessage. Nothing is changed or blocked.
 */
(() => {
  const SOURCE = "poe-tradedeck";
  const isWhisper = (t) => typeof t === "string" && /^@\S+\s/.test(t.trim());
  const forward = (t) => {
    if (isWhisper(t)) window.postMessage({ source: SOURCE, type: "whisper", text: t.trim() }, location.origin);
  };

  try {
    const clip = navigator.clipboard;
    if (clip && typeof clip.writeText === "function") {
      const original = clip.writeText.bind(clip);
      clip.writeText = (t) => {
        forward(t);
        return original(t);
      };
    }
  } catch {
    /* clipboard API unavailable – fall back to the copy event below */
  }

  // Older code paths use document.execCommand("copy") on a hidden textarea.
  document.addEventListener(
    "copy",
    () => {
      const active = document.activeElement;
      const t =
        active && "value" in active && typeof active.value === "string"
          ? active.value.substring(active.selectionStart ?? 0, active.selectionEnd ?? active.value.length)
          : String(window.getSelection() || "");
      forward(t);
    },
    true
  );
})();
