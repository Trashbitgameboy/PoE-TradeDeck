#!/usr/bin/env node
/*
 * Packs src/ (plus the update helper in tools/updater/) into dist/poe-tradedeck-<version>.zip.
 * `node scripts/build.mjs --store` leaves the helper out, for the Chrome Web Store.
 * Zero dependencies: writes a standard ZIP (deflate) with Node's built-in zlib,
 * so it runs the same on Windows, macOS and Linux.
 *
 *   node scripts/build.mjs          -> build zip
 *   node scripts/build.mjs --check  -> only validate the manifest
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const dist = join(root, "dist");

// ---------- manifest validation ----------
const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const errors = [];

if (manifest.manifest_version !== 3) errors.push("manifest_version muss 3 sein");
if (manifest.version !== pkg.version) {
  errors.push(`Version stimmt nicht überein: manifest ${manifest.version} ≠ package.json ${pkg.version}`);
}
const referenced = [
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
  manifest.action?.default_popup,
  manifest.side_panel?.default_path?.split("?")[0],
  manifest.background?.service_worker,
  ...(manifest.content_scripts || []).flatMap((c) => [...(c.js || []), ...(c.css || [])])
].filter(Boolean);
for (const file of referenced) {
  if (!existsSync(join(src, file))) errors.push(`Fehlende Datei: src/${file}`);
}

if (errors.length) {
  console.error("✗ Manifest-Prüfung fehlgeschlagen:\n  - " + errors.join("\n  - "));
  process.exit(1);
}
console.log(`✓ Manifest ok (v${manifest.version}, ${referenced.length} Dateien referenziert)`);
if (process.argv.includes("--check")) process.exit(0);

// ---------- zip ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (name.startsWith(".")) return [];
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

// Fixed DOS timestamp (2026-01-01) keeps builds reproducible.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

function writeZip(entries, outPath) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const { data, path } of entries) {
    const name = Buffer.from(path);
    const packed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, packed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + packed.length;
  }

  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);

  mkdirSync(dist, { recursive: true });
  writeFileSync(outPath, Buffer.concat([...locals, ...centrals, end]));
  console.log(`✓ ${relative(root, outPath)} (${centrals.length / 2} Dateien, ${(statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

function firefoxManifest(base) {
  const ff = structuredClone(base);
  delete ff.minimum_chrome_version;
  delete ff.side_panel;
  // Firefox before 128 does not know "world": "MAIN"; there the in-page dialog path covers it.
  ff.content_scripts = (ff.content_scripts || []).filter((c) => c.world !== "MAIN");
  ff.permissions = (ff.permissions || []).filter((p) => p !== "sidePanel" && p !== "offscreen");
  ff.background = {
    scripts: ["lib/storage.js", "lib/update.js", "background/ninja.js", "background/service-worker.js"]
  };
  ff.sidebar_action = {
    default_title: ff.name,
    default_panel: "popup/popup.html",
    default_icon: ff.action?.default_icon || ff.icons
  };
  ff.browser_specific_settings = {
    gecko: {
      id: "poe-tradedeck@trashbitgameboy.github.io",
      strict_min_version: "121.0"
    }
  };
  return Buffer.from(JSON.stringify(ff, null, 2) + "\n", "utf8");
}

// The extension itself (src/) plus the update helper under tools/updater/, so a
// ZIP install has it too. `--store` leaves the helper out (Chrome Web Store).
const HELPER = ["install.sh", "install.py", "tradedeck_updater.py", "install.ps1", "tradedeck_updater.ps1"].map((f) =>
  join(root, "tools", "updater", f)
);
const srcEntries = walk(src)
  .sort()
  .map((file) => ({ data: readFileSync(file), path: relative(src, file).split(sep).join("/") }));
const helperEntries = process.argv.includes("--store")
  ? []
  : HELPER.map((file) => ({ data: readFileSync(file), path: relative(root, file).split(sep).join("/") }));

// 1. Chromium ZIP (Chrome, Brave, Edge, Opera, Vivaldi)
writeZip([...srcEntries, ...helperEntries], join(dist, `poe-tradedeck-${manifest.version}.zip`));

// 2. Firefox Add-on XPI (Manifest V3 with sidebar_action + background scripts)
const ffManifestBuf = firefoxManifest(manifest);
const ffEntries = srcEntries.map((e) => (e.path === "manifest.json" ? { path: e.path, data: ffManifestBuf } : e));
writeZip(ffEntries, join(dist, `poe-tradedeck-${manifest.version}-firefox.xpi`));
