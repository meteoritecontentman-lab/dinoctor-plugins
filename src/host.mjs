// Dinoctor Plugin Host.
//
// Loads plugins from ~/Dinoctor/Plugins (by default), runs them in isolated child processes, enforces
// permissions, and talks to Dinoctor through its local HTTP bridge.
//
// Usage:
//   import { PluginHost } from "dinoctor-plugins";
//   const host = new PluginHost();
//   const report = await host.discover();
//   await host.startAll();

import { readFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { engineUp } from "./engine.mjs";
import { pluginsRoot, pluginDataRoot } from "./config.mjs";
import { readManifest } from "./manifest.mjs";
import { PluginRunner } from "./runner.mjs";
import { assertPermission } from "./permissions.mjs";

const safeMkdir = (dir) => mkdirSync(dir, { recursive: true });

export class PluginHost {
  constructor({ root = pluginsRoot(), dataRoot = pluginDataRoot() } = {}) {
    this.root = root;
    this.dataRoot = dataRoot;
    this.plugins = new Map(); // id -> { manifest, runner }
    this.errors = [];
    this.events = [];
  }

  emit(type, detail = {}) {
    const event = { at: new Date().toISOString(), type, ...detail };
    this.events.push(event);
    if (this.events.length > 200) this.events.shift();
    this.onEvent?.(event);
  }

  async discover() {
    this.plugins.clear();
    this.errors = [];
    if (!existsSync(this.root)) {
      safeMkdir(this.root);
      this.emit("discovered", { found: 0, root: this.root });
      return this.list();
    }

    const entries = readdirSync(this.root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(this.root, entry.name);
      try {
        const manifest = readManifest(dir);
        if (this.plugins.has(manifest.id)) {
          this.errors.push({ id: manifest.id, dir, error: `Duplicate plugin id "${manifest.id}".` });
          continue;
        }
        const runner = new PluginRunner(manifest);
        runner.emit = (type, detail) => this.emit(type, { plugin: manifest.id, ...detail });
        this.plugins.set(manifest.id, { manifest, runner });
        this.emit("loaded", { id: manifest.id, name: manifest.name, version: manifest.version });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.errors.push({ dir, error: message });
        this.emit("error", { dir, error: message });
      }
    }

    this.emit("discovered", { found: this.plugins.size, errors: this.errors.length, root: this.root });
    return this.list();
  }

  list() {
    const plugins = [...this.plugins.values()].map(({ manifest, runner }) => ({
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      permissions: manifest.permissions,
      commands: manifest.contributes.commands,
      panels: manifest.contributes.panels,
      state: runner.state,
    }));
    return { root: this.root, plugins, errors: this.errors };
  }

  get(id) {
    const item = this.plugins.get(id);
    if (!item) throw new Error(`No plugin called "${id}".`);
    return item;
  }

  async start(id) {
    const { manifest, runner } = this.get(id);
    await runner.start();
    this.emit("started", { id: manifest.id });
    return { id: manifest.id, state: runner.state };
  }

  async stop(id) {
    const { manifest, runner } = this.get(id);
    await runner.stop();
    this.emit("stopped", { id: manifest.id });
    return { id: manifest.id, state: runner.state };
  }

  async startAll() {
    for (const id of this.plugins.keys()) {
      try {
        await this.start(id);
      } catch (error) {
        this.emit("error", { id, error: error instanceof Error ? error.message : String(error) });
      }
    }
    return this.list();
  }

  async stopAll() {
    for (const id of this.plugins.keys()) {
      await this.stop(id).catch(() => {});
    }
    return this.list();
  }

  async runCommand(id, commandId, args = {}) {
    const engine = await engineUp();
    if (!engine.page) throw new Error("Dinoctor is not running, so the plugin can't reach the app. Open Dinoctor first.");
    const { manifest, runner } = this.get(id);
    return await runner.invoke(commandId, args ?? {});
  }

  commands() {
    const out = [];
    for (const { manifest, runner } of this.plugins.values()) {
      for (const command of manifest.contributes.commands) {
        out.push({ plugin: manifest.id, pluginName: manifest.name, state: runner.state, ...command });
      }
    }
    return out;
  }

  panels() {
    const out = [];
    for (const { manifest, runner } of this.plugins.values()) {
      for (const panel of manifest.contributes.panels) {
        out.push({ plugin: manifest.id, pluginName: manifest.name, state: runner.state, entry: path.join(manifest.dir, panel.entry), ...panel });
      }
    }
    return out;
  }

  // Install a plugin from a local folder or a .dinoplugin / .zip file.
  async install(source) {
    safeMkdir(this.root);
    const absolute = path.resolve(source);
    if (!existsSync(absolute)) throw new Error(`Nothing at ${source}.`);

    let dir = absolute;
    if (absolute.endsWith(".dinoplugin") || absolute.endsWith(".zip")) {
      const bytes = readFileSync(absolute);
      const tree = unzipSync(bytes);
      const manifestPath = Object.keys(tree).find((name) => name.endsWith("manifest.json") && !name.includes("__MACOSX"));
      if (!manifestPath) throw new Error("This archive has no manifest.json.");
      const top = manifestPath.split("/")[0];
      const pluginId = top || path.basename(absolute).replace(/\.(dinoplugin|zip)$/i, "");
      dir = path.join(this.root, pluginId);
      if (existsSync(dir)) rmSync(dir, { recursive: true });
      safeMkdir(dir);
      for (const [name, data] of Object.entries(tree)) {
        const target = path.resolve(dir, name);
        if (!target.startsWith(path.resolve(dir))) continue;
        if (name.endsWith("/")) {
          safeMkdir(target);
        } else {
          safeMkdir(path.dirname(target));
          const { writeFileSync } = await import("node:fs");
          writeFileSync(target, data);
        }
      }
    } else if (!existsSync(path.join(absolute, "manifest.json"))) {
      throw new Error(`No manifest.json in ${source}.`);
    } else {
      const manifest = readManifest(absolute);
      dir = path.join(this.root, manifest.id);
      safeMkdir(dir);
      for (const name of readdirSync(absolute)) {
        const from = path.join(absolute, name);
        const to = path.join(dir, name);
        copyFileSync(from, to);
      }
    }

    await this.discover();
    return this.get(readManifest(dir).id).manifest;
  }

  uninstall(id) {
    const { manifest, runner } = this.get(id);
    runner.stop().catch(() => {});
    rmSync(manifest.dir, { recursive: true });
    this.plugins.delete(id);
    this.emit("uninstalled", { id });
    return { id, removed: true };
  }
}
