#!/usr/bin/env node
// Small CLI to manage plugins locally. Built for the proof of concept.

import { resolve } from "node:path";
import { PluginHost } from "./host.mjs";
import { engineUp } from "./engine.mjs";
import { pluginsRoot, pluginDataRoot } from "./config.mjs";
import { API_VERSION } from "./manifest.mjs";
import { PERMISSION_NOTES } from "./permissions.mjs";
import { startPanelServer } from "./panel-server.mjs";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const cmd = args[0];

const help = () => {
  console.log(`dinoctor-plugin — manage Dinoctor plugins

Usage:
  dinoctor-plugin doctor
  dinoctor-plugin list
  dinoctor-plugin install <folder-or-.dinoplugin>
  dinoctor-plugin uninstall <plugin-id>
  dinoctor-plugin run <plugin-id> <command-id> [--arg name=value ...]
  dinoctor-plugin serve [--port 4799]
  dinoctor-plugin demo

Folders:
  Plugins:     ${pluginsRoot()}
  Plugin data: ${pluginDataRoot()}

Manifest API version: ${API_VERSION}
`);
};

const parseRunArgs = (values) => {
  const out = {};
  for (const value of values) {
    const i = value.indexOf("=");
    if (i < 1) throw new Error(`Bad argument "${value}". Use --arg name=value.`);
    const key = value.slice(0, i);
    let raw = value.slice(i + 1);
    try { raw = JSON.parse(raw); } catch { /* keep string */ }
    out[key] = raw;
  }
  return out;
};

const doctor = async () => {
  const up = await engineUp();
  console.log("Dinoctor bridge:", up.page ? `open on port ${up.port}` : up.engine ? "engine running but window not open" : "not open");
  console.log("Plugins folder:   ", pluginsRoot());
  console.log("Plugin data:      ", pluginDataRoot());
  console.log("Manifest API:     ", API_VERSION);
  console.log("\nPermissions:");
  for (const [name, note] of Object.entries(PERMISSION_NOTES)) console.log(`  - ${name}: ${note}`);
};

const list = async () => {
  const host = new PluginHost();
  const report = await host.discover();
  if (!report.plugins.length) console.log(`No plugins found in ${report.root}`);
  for (const plugin of report.plugins) {
    console.log(`${plugin.id} v${plugin.version} [${plugin.state}] — ${plugin.name}`);
    if (plugin.description) console.log(`  ${plugin.description}`);
    if (plugin.commands.length) console.log(`  Commands: ${plugin.commands.map((c) => c.id).join(", ")}`);
    if (plugin.panels.length) console.log(`  Panels:   ${plugin.panels.map((p) => p.title).join(", ")}`);
  }
  if (report.errors.length) {
    console.log("\nErrors:");
    for (const error of report.errors) console.log(`  - ${error.dir || error.id}: ${error.error}`);
  }
};

const run = async () => {
  const pluginId = args[1];
  const commandId = args[2];
  if (!pluginId || !commandId) throw new Error("Usage: dinoctor-plugin run <plugin-id> <command-id> [--arg name=value]");
  const argFlags = [];
  for (let i = 3; i < args.length; i++) {
    if (args[i] === "--arg") {
      i += 1;
      if (args[i]) argFlags.push(args[i]);
    }
  }
  const host = new PluginHost();
  await host.discover();
  const result = await host.runCommand(pluginId, commandId, parseRunArgs(argFlags));
  console.log(JSON.stringify(result, null, 2));
};

const install = async () => {
  const source = args[1];
  if (!source) throw new Error("Usage: dinoctor-plugin install <folder-or-.dinoplugin>");
  const host = new PluginHost();
  const manifest = await host.install(resolve(source));
  console.log(`Installed ${manifest.name} (${manifest.id} v${manifest.version}).`);
};

const uninstall = async () => {
  const id = args[1];
  if (!id) throw new Error("Usage: dinoctor-plugin uninstall <plugin-id>");
  const host = new PluginHost();
  await host.discover();
  host.uninstall(id);
  console.log(`Uninstalled ${id}.`);
};

const serve = async () => {
  const portFlag = args.indexOf("--port");
  const port = portFlag >= 0 ? Number(args[portFlag + 1]) : 4799;
  const server = await startPanelServer({ port });
  console.log(`Panel server: http://127.0.0.1:${port}`);
  console.log("Open a plugin panel from the list printed there (local only).");
};

const demo = async () => {
  const host = new PluginHost();
  await host.discover();
  const report = host.list();
  console.log("Plugins loaded:", report.plugins.map((p) => `${p.id}@${p.version}`).join(", ") || "(none)");
  console.log("To try: 1) open Dinoctor, 2) run `node src/cli.mjs serve`, 3) open the panel URL shown.");
};

const main = async () => {
  if (!cmd || cmd === "--help" || cmd === "-h") return help();
  if (cmd === "doctor") return await doctor();
  if (cmd === "list") return await list();
  if (cmd === "install") return await install();
  if (cmd === "uninstall") return await uninstall();
  if (cmd === "run") return await run();
  if (cmd === "serve") return await serve();
  if (cmd === "demo") return await demo();
  throw new Error(`Unknown command "${cmd}". Run --help.`);
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) main().catch((error) => { console.error(error.message); process.exit(1); });
