#!/usr/bin/env node
// Build a minimal .dinoplugin archive (zip) from a plugin folder.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, basename } from "node:path";
import { zipSync } from "fflate";
import { readdirSync, statSync } from "node:fs";

const walk = (dir, base = dir) => {
  const out = {};
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    const rel = full.slice(base.length + 1);
    if (statSync(full).isDirectory()) Object.assign(out, walk(full, base));
    else out[rel] = new Uint8Array(readFileSync(full));
  }
  return out;
};

const folder = resolve(process.argv[2] || "");
if (!folder) {
  console.error("Usage: node examples/pack-plugin.mjs <plugin-folder> [output.dinoplugin]");
  process.exit(1);
}
const data = walk(folder);
const outFile = process.argv[3] || `${basename(folder)}.dinoplugin`;
writeFileSync(outFile, zipSync(data, { level: 6 }));
console.log(`Wrote ${resolve(outFile)}`);
