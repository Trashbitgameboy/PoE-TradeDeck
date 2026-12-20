/*
 * PoE TradeDeck – live-search alert sounds.
 * Classic script (globalThis.TDSounds), shared by content script and side panel.
 *
 * Public sounds include one synthesized sound per active skin.
 * IMPORTANT for upcoming skins (poe2, midnight, blood, parchment, ...):
 * when enabling a new skin in lib/skins.js, also add a matching "skin-<id>"
 * sound entry + synth preset here!
 */
(() => {
  const SOUNDS = [
    // Public sounds (visible to everyone)
    { id: "beep", name: "Standard-Signalton", synth: "beep" },
    { id: "skin-classic", name: "Klassisch · Orb-Glocke", synth: "classic" },
    { id: "skin-minimal", name: "Minimal · Sanfter Ping", synth: "minimal" },
    { id: "skin-pob", name: "PoB-Stil · Doppel-Klick", synth: "pob" },
    { id: "skin-pixel", name: "Pixel-RPG · 8-Bit Fanfare", synth: "pixel" },
    { id: "skin-decker", name: "Decker · Cyberdeck-Ping", synth: "decker" },
    // Hidden Easter-egg clips (only shown after secret unlock)
    { id: "hallo", name: "Hallo?", file: "sounds/hallo.mp3", secret: true },
    { id: "meddl", name: "Meddl!", file: "sounds/meddl.mp3", secret: true },
    { id: "a-frosch", name: "A Frosch!", file: "sounds/a-frosch.mp3", secret: true },
    { id: "traut-euch", name: "Traut euch, kommt zu mir!", file: "sounds/traut-euch.mp3", secret: true },
    { id: "niemals-besiegen", name: "Ihr werdet mich niemals besiegen!", file: "sounds/niemals-besiegen.mp3", secret: true },
    { id: "geiles-stueck", name: "Geiles Stück, du geiles", file: "sounds/geiles-stueck.mp3", secret: true },
    { id: "verdammten", name: "Verdammte A***löcher!", file: "sounds/verdammten.mp3", secret: true },
    { id: "not-expected", name: "I not expected", file: "sounds/not-expected.mp3", secret: true },
    { id: "warum", name: "Warum?!", file: "sounds/warum.mp3", secret: true },
    { id: "hau-ab", name: "Hau ab!", file: "sounds/hau-ab.mp3", secret: true },
    { id: "mikro-kaputt", name: "Mikro kaputt", file: "sounds/mikro-kaputt.mp3", secret: true },
    { id: "aehm", name: "Ähm …", file: "sounds/aehm.mp3", secret: true },
    { id: "aaah", name: "Aaah!", file: "sounds/aaah.mp3", secret: true },
    { id: "boah", name: "Boah!", file: "sounds/boah.mp3", secret: true }
  ];

  const DEFAULT_SOUND = "beep";
  const list = (includeSecret = false) => SOUNDS.filter((s) => includeSecret || !s.secret);
  const resolve = (id, includeSecret = false) => {
    const hit = SOUNDS.find((s) => s.id === id);
    if (hit && (includeSecret || !hit.secret)) return hit;
    return SOUNDS[0];
  };

  let audioCtx;
  let activeAudio;

  function ctx() {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function tone(c, { type = "sine", freq, freqEnd, start = 0, dur = 0.2, vol = 0.4 }) {
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    gain.gain.setValueAtTime(Math.max(0.001, vol), t0);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playSynth(preset, vol) {
    try {
      const c = ctx();
      if (preset === "classic") {
        // Warm PoE orb-drop metallic chime (fundamental + fifth + shimmer)
        tone(c, { type: "triangle", freq: 587.33, start: 0, dur: 0.42, vol: vol * 0.65 });
        tone(c, { type: "sine", freq: 880, start: 0.04, dur: 0.48, vol: vol * 0.5 });
        tone(c, { type: "sine", freq: 1760, start: 0.06, dur: 0.35, vol: vol * 0.25 });
      } else if (preset === "minimal") {
        // Soft, understated single pluck
        tone(c, { type: "sine", freq: 660, freqEnd: 650, start: 0, dur: 0.18, vol: vol * 0.55 });
      } else if (preset === "pob") {
        // Crisp utility double-tick
        tone(c, { type: "triangle", freq: 1046.5, start: 0, dur: 0.07, vol: vol * 0.55 });
        tone(c, { type: "triangle", freq: 1318.5, start: 0.09, dur: 0.11, vol: vol * 0.55 });
      } else if (preset === "pixel") {
        // 8-bit RPG square-wave arpeggio (C5 -> E5 -> G5 -> C6)
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          tone(c, { type: "square", freq: f, start: i * 0.065, dur: i === 3 ? 0.22 : 0.07, vol: vol * 0.28 })
        );
      } else if (preset === "decker") {
        // Cyberdeck neon synth sweep + high ping
        tone(c, { type: "sawtooth", freq: 320, freqEnd: 1280, start: 0, dur: 0.14, vol: vol * 0.28 });
        tone(c, { type: "square", freq: 1568, freqEnd: 1175, start: 0.13, dur: 0.16, vol: vol * 0.22 });
      } else {
        // Default two-step triangle beep
        const t0 = c.currentTime;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(880, t0);
        osc.frequency.setValueAtTime(1320, t0 + 0.09);
        gain.gain.setValueAtTime(Math.max(0.01, vol), t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
        osc.connect(gain).connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      }
    } catch {
      /* audio blocked until the user interacts with the page */
    }
  }

  function resolveUrl(file) {
    if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
      const url = chrome.runtime.getURL(file);
      if (!/^[a-z]+:/i.test(url) && location.pathname.includes("/popup/")) return `../${url}`;
      return url;
    }
    return file;
  }

  function play(id = DEFAULT_SOUND, volume = 0.5, includeSecret = true) {
    const vol = Math.min(1, Math.max(0, Number(volume) || 0));
    if (vol <= 0) return;
    const entry = resolve(id, includeSecret);
    if (!entry.file) return playSynth(entry.synth || "beep", vol);
    try {
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      }
      activeAudio = new Audio(resolveUrl(entry.file));
      activeAudio.volume = vol;
      activeAudio.play().catch(() => {});
    } catch {
      playSynth("beep", vol);
    }
  }

  globalThis.TDSounds = { SOUNDS, DEFAULT_SOUND, list, resolve, play };
})();
