#!/usr/bin/env node
// Cross-platform bootstrap for the Dinoctor Plugins beta (for Meteorite only).
// Installs example plugins into the standard folder and prints next steps.

import { existsSync, mkdirSync, cpSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir, platform } from "node:os";
import { pluginsRoot, pluginDataRoot } from "../src/config.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dest = pluginsRoot();

console.log("Dinoctor Plugins (beta) bootstrap");
console.log("Platform:", platform());
console.log("Plugins folder:", dest);
console.log("Plugin data:", pluginDataRoot());
mkdirSync(dest, { recursive: true });
mkdirSync(pluginDataRoot(), { recursive: true });

const examples = ["shot-checker", "shot-recipe"];
for (const name of examples) {
  const from = resolve(root, "examples", name);
  const to = resolve(dest, name);
  if (existsSync(to)) {
    console.log(`- skip (exists): ${name}`);
    continue;
  }
  cpSync(from, to, { recursive: true });
  console.log(`- installed: ${name}`);
}

console.log("\nNext steps:");
console.log("1) Open Dinoctor.");
console.log("2) From this repo run: npm install (if not done) then `node src/cli.mjs serve`");
console.log("3) Open http://127.0.0.1:4799 and use the Plugins UI (beta).");
console.log("\nThis is a beta for you (Meteorite). Do not distribute yet.");
