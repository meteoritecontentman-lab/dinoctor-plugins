// One plugin running in its own Node child process. The child never calls Dinoctor directly: it sends
// requests over JSON lines, the host enforces permissions and forwards them to the engine.

import { fork } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { call } from "./engine.mjs";
import { assertPermission, assertToolAllowed } from "./permissions.mjs";
import { pluginDataDir } from "./config.mjs";

const MAX_LOG = 200;

export class PluginRunner {
  constructor(manifest) {
    this.manifest = manifest;
    this.child = null;
    this.ready = null;
    this.pendingApi = new Map();
    this.pendingInvoke = new Map();
    this.pendingPanel = new Map();
    this.logs = [];
    this.nextId = 1;
  }

  log(level, message) {
    const entry = { at: new Date().toISOString(), level, message };
    this.logs.push(entry);
    if (this.logs.length > MAX_LOG) this.logs.shift();
    this.emit("log", entry);
  }

  emit() {
    // Hook for the host to listen.
  }

  get state() {
    if (!this.child) return "stopped";
    return this.ready ? "running" : "starting";
  }

  start() {
    if (this.child) return this.ready;

    const runnerPath = new URL("./runner.mjs", import.meta.url);
    const main = path.join(this.manifest.dir, this.manifest.main);
    const dataDir = pluginDataDir(this.manifest.id);

    this.child = fork(runnerPath, [], {
      stdio: ["ignore", "pipe", "pipe", "ipc"],
      env: {
        ...process.env,
        DINOCTOR_PLUGIN_ID: this.manifest.id,
        DINOCTOR_PLUGIN_DIR: this.manifest.dir,
        DINOCTOR_PLUGIN_DATA_DIR: dataDir,
        DINOCTOR_PLUGIN_VERSION: this.manifest.version,
        DINOCTOR_PLUGIN_MAIN: main,
      },
    });

    // If someone added a pipe, keep a small readable tail without corrupting JSON IPC on stdin/stdout.
    for (const [name, stream] of Object.entries({ stdout: this.child.stdout, stderr: this.child.stderr })) {
      if (!stream) continue;
      stream.on("data", (chunk) => this.log(name === "stderr" ? "stderr" : "info", String(chunk).trimEnd()));
    }

    this.ready = new Promise((resolve, reject) => {
      const onMessage = (message) => {
        if (!message || typeof message !== "object") return;

        if (message.type === "ready") {
          this.child.off("message", onMessage);
          this.child.on("message", (msg) => this._onMessage(msg));
          this.log("info", `Plugin ready (${message.commands?.length || 0} command(s)).`);
          resolve(message);
          return;
        }
        if (message.type === "fatal") {
          this.child.off("message", onMessage);
          reject(new Error(message.error || "Plugin crashed while starting."));
        }
      };
      this.child.on("message", onMessage);
      this.child.on("exit", (code) => {
        this.child = null;
        this.ready = null;
        for (const pending of [...this.pendingInvoke.values(), ...this.pendingPanel.values()]) pending.reject(new Error("Plugin process stopped."));
        for (const pending of this.pendingApi.values()) pending.reject(new Error("Plugin process stopped."));
        this.pendingInvoke.clear();
        this.pendingPanel.clear();
        this.pendingApi.clear();
        if (code !== 0 && code !== null) this.log("error", `Plugin exited with code ${code}.`);
      });
    });

    return this.ready;
  }

  async stop() {
    if (!this.child) return;
    try {
      this.child.send({ type: "shutdown" });
    } catch {
      // Already gone.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (this.child) {
      this.child.kill("SIGTERM");
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (this.child) this.child.kill("SIGKILL");
    }
  }

  async callApi(method, params = {}) {
    await this.start();
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pendingApi.set(id, { resolve, reject });
      this.child.send({ type: "api", id, method, params });
    });
  }

  async _onMessage(message) {
    if (!message || typeof message !== "object") return;

    if (message.type === "log") {
      this.log(message.level || "info", message.message || "");
      return;
    }
    if (message.type === "result") {
      const pending = this.pendingInvoke.get(message.id);
      if (pending) {
        this.pendingInvoke.delete(message.id);
        message.ok ? pending.resolve(message.value) : pending.reject(Object.assign(new Error(message.error || "Command failed."), { code: message.code }));
      }
      return;
    }
    if (message.type === "panelResult") {
      const pending = this.pendingPanel.get(message.id);
      if (pending) {
        this.pendingPanel.delete(message.id);
        message.ok ? pending.resolve(message.value) : pending.reject(new Error(message.error || "Panel request failed."));
      }
      return;
    }

    if (message.type === "api") {
      try {
        const value = await this._handleApi(message.method, message.params || {});
        this.child.send({ type: "apiResult", id: message.id, ok: true, value });
      } catch (error) {
        this.child.send({
          type: "apiResult",
          id: message.id,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          code: error?.code,
        });
      }
    }
  }

  async _handleApi(method, params) {
    if (method === "project.get") {
      assertPermission(this.manifest, "project:read", "project.get");
      return await call("get_project");
    }
    if (method === "project.shot") {
      assertPermission(this.manifest, "project:read", "project.shot");
      return await call("get_shot", params.shot ?? {});
    }
    if (method === "call") {
      assertToolAllowed(this.manifest, params.tool, params.args ?? {});
      return await call(params.tool, params.args ?? {});
    }
    if (method === "edit") {
      assertPermission(this.manifest, "project:write", "edit_project");
      const changes = params.changes;
      if (!Array.isArray(changes) || !changes.length) throw new Error("edit needs at least one change.");
      const { changes: _changes, ...options } = params;
      return await call("edit_project", { changes, ...options });
    }
    if (method === "storage.get" || method === "storage.set") {
      // A plugin may always read/write its own data directory (never another plugin's).
      // Anything outside its dataDir is denied in the runner sandbox.
      throw new Error("storage is handled by the host panel bridge, not the plugin process.");
    }
    if (method === "fetch") {
      assertPermission(this.manifest, "network", "fetch");
      const url = String(params.url || "");
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") throw new Error("dino.fetch only allows https URLs (no http, file or local network).");
      const response = await fetch(url, {
        method: params.options?.method || "GET",
        headers: params.options?.headers,
        body: params.options?.body,
        signal: AbortSignal.timeout(15000),
      });
      const text = await response.text();
      return { status: response.status, ok: response.ok, headers: Object.fromEntries(response.headers.entries()), body: text };
    }
    throw new Error(`Unknown host API "${method}".`);
  }

  async invoke(commandId, args = {}) {
    await this.start();
    const command = this.manifest.contributes.commands.find((c) => c.id === commandId);
    if (!command) throw new Error(`Plugin "${this.manifest.id}" has no command "${commandId}".`);
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pendingInvoke.set(id, { resolve, reject });
      this.child.send({ type: "invoke", id, command: commandId, args });
    });
  }

  async sendPanelMessage(panelId, message) {
    await this.start();
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pendingPanel.set(id, { resolve, reject });
      this.child.send({ type: "panel", id, panelId, message });
    });
  }
}
