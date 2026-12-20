/*
 * PoE TradeDeck – skin registry.
 * A skin is a set of CSS variables in popup.css: body[data-skin="<id>"] { ... }.
 * To ship a new skin:
 *   1. Add its CSS block in popup.css (and optional [data-td-skin="<id>"] rules in content.css).
 *   2. Add a matching live-alert sound ("skin-<id>") in lib/sounds.js.
 *   3. Set `available: true` here.
 */
(() => {
  const SKINS = [
    { id: "classic", name: "Klassisch", hint: "wie die PoE-2-Trade-Seite: Schwarz, Schiefergrau & Braun", available: true },
    { id: "minimal", name: "Minimal", hint: "flach, ruhig, Systemschrift", available: true },
    { id: "pob", name: "PoB-Stil", hint: "angelehnt an Path of Building", available: true },
    { id: "pixel", name: "Pixel-RPG", hint: "8-Bit-Dialogfenster, Retro-Palette", available: true },
    { id: "decker", name: "Decker", hint: "Cyberdeck-Terminal: Neon, Matrix-Raster, Scanlines", available: true },
    { id: "poe2", name: "Wraeclast 2", hint: "kühler Stein, PoE-2-Blau", available: false },
    { id: "midnight", name: "Mitternacht", hint: "fast schwarz, wenig Kontrast", available: false },
    { id: "blood", name: "Blutopfer", hint: "Tiefrot, Kampagnen-Stil", available: false },
    { id: "parchment", name: "Pergament", hint: "helles Design", available: false }
  ];

  const DEFAULT_SKIN = "classic";
  const resolve = (id) => (SKINS.find((s) => s.id === id && s.available) || SKINS[0]).id;

  globalThis.TDSkins = { SKINS, DEFAULT_SKIN, resolve };
})();
