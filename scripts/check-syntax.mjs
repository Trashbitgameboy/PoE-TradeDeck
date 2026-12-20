#!/usr/bin/env node
/* Syntax-checks every JavaScript file in src/ with `node --check`. */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../src", import.meta.url));
const walk = (d) =>
  readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));

let failed = 0;
for (const file of walk(src).filter((f) => f.endsWith(".js"))) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (e) {
    failed++;
    console.error(`✗ ${file}\n${e.stderr}`);
  }
}
if (failed) process.exit(1);
console.log("✓ Syntax ok");
