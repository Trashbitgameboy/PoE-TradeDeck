#!/usr/bin/env node
/*
 * Builds dist/demo/: the real extension code from src/ running on a mocked
 * trade page, with chrome.* APIs faked by scripts/demo/stub.js.
 * Open dist/demo/index.html via a local web server, e.g. `npx serve dist/demo`.
 */
import { cpSync, readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "dist", "demo");
const { version } = JSON.parse(readFileSync(join(root, "src", "manifest.json"), "utf8"));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

cpSync(join(root, "src"), out, { recursive: true });
rmSync(join(out, "manifest.json"));
rmSync(join(out, "background"), { recursive: true });
cpSync(join(root, "scripts", "demo", "stub.js"), join(out, "stub.js"));

const index = readFileSync(join(root, "scripts", "demo", "index.html"), "utf8").replace(
  '<script src="stub.js"></script>',
  `<script>window.DEMO_VERSION=${JSON.stringify(version)};</script>\n<script src="stub.js"></script>`
);
// Every content script of the manifest must be loaded by the demo page too.
const manifest = JSON.parse(readFileSync(join(root, "src", "manifest.json"), "utf8"));
const missing = manifest.content_scripts
  .flatMap((c) => c.js || [])
  .filter((js) => !index.includes(`src="${js}"`));
if (missing.length) {
  console.error(`✗ scripts/demo/index.html lädt nicht: ${missing.join(", ")}`);
  process.exit(1);
}
writeFileSync(join(out, "index.html"), index);

// The popup runs in an iframe and shares the parent's fake chrome object.
const popupPath = join(out, "popup", "popup.html");
const popup = readFileSync(popupPath, "utf8")
  .replace(
    "<script",
    `<script>window.chrome=parent.demoChrome;window.fetch=(u,o)=>parent.demoChrome._fetch(u,o);window.confirm=()=>true;window.alert=()=>{};</script>\n    <style>body{width:auto}</style>\n    <script`
  )
  .replace(
    "</body>",
    `<script>document.getElementById("pob-input").value="https://pobb.in/Beispiel-Deadeye";</script>\n  </body>`
  );
writeFileSync(popupPath, popup);

// The folder window opens as an overlay frame (see windows.create in stub.js).
const folderPath = join(out, "popup", "folder.html");
const folder = readFileSync(folderPath, "utf8").replace(
  "<script",
  `<script>window.chrome=parent.demoChrome;window.close=()=>parent.demoChrome._closeDialog();</script>\n    <style>body{width:auto}</style>\n    <script`
);
writeFileSync(folderPath, folder);

console.log(`✓ Demo gebaut: dist/demo/index.html (v${version})`);
