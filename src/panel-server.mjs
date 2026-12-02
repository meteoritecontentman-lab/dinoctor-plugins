// Minimal local HTTP server that serves plugin panel files and forwards panel messages to the host.
// This is intentionally simple for the proof of concept (no Electron/WebView yet).

import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { URL } from "node:url";
import { PluginHost } from "./host.mjs";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
    req.on("error", reject);
  });

export const startPanelServer = async ({ port = 4799, host = "127.0.0.1" } = {}) => {
  const pluginHost = new PluginHost();
  await pluginHost.discover();
  await pluginHost.startAll();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${host}:${port}`);
    const send = (status, body, type = "application/json") => {
      res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
      res.end(body);
    };

    try {
      if (url.pathname === "/api/list") {
        return send(200, JSON.stringify({ ...pluginHost.list(), commands: pluginHost.commands(), panels: pluginHost.panels() }, null, 2));
      }

      if (url.pathname === "/api/command" && req.method === "POST") {
        const { plugin, command, args } = JSON.parse((await readBody(req)) || "{}");
        const value = await pluginHost.runCommand(plugin, command, args ?? {});
        return send(200, JSON.stringify({ ok: true, value }, null, 2));
      }

      if (url.pathname === "/api/panel-message" && req.method === "POST") {
        const { plugin, panel, message } = JSON.parse((await readBody(req)) || "{}");
        const runner = pluginHost.get(plugin).runner;
        const value = await runner.sendPanelMessage(panel, message ?? {});
        return send(200, JSON.stringify({ ok: true, value }, null, 2));
      }

      // Serve panel assets from within a plugin directory.
      if (url.pathname.startsWith("/panel/")) {
        const rest = decodeURIComponent(url.pathname.slice("/panel/".length));
        const [pluginId, ...parts] = rest.split("/");
        if (!pluginId) return send(404, "Not found");
        const item = pluginHost.plugins.get(pluginId);
        if (!item) return send(404, "Unknown plugin");
        const file = path.resolve(item.manifest.dir, ...parts);
        if (!file.startsWith(path.resolve(item.manifest.dir))) return send(403, "Forbidden");
        if (!existsSync(file) || !file.match(/\.(html|js|mjs|css|json|svg|png|jpg)$/i)) return send(404, "Not found");
        const bytes = readFileSync(file);
        return send(200, bytes, MIME[path.extname(file).toLowerCase()] || "application/octet-stream");
      }

      if (url.pathname === "/") {
        const html = `<!doctype html>
<meta charset="utf-8">
<title>Dinoctor Plugin Host</title>
<style>body{font:14px/1.5 system-ui;max-width:900px;margin:32px auto;padding:0 16px;color:#111}h1{font-size:20px}pre{background:#f4f4f4;padding:12px;overflow:auto}a{color:#0b62d6}li{margin:8px 0}.muted{color:#555}</style>
<h1>Dinoctor Plugin Host (POC)</h1>
<p class="muted">Local only. Plugins talk to the running Dinoctor app through the same bridge as the official MCP server.</p>
<div id="root">Loading…</div>
<script type="module">
  const res = await fetch("/api/list");
  const data = await res.json();
  const root = document.getElementById("root");
  if (!data.plugins.length) { root.innerHTML = "<p>No plugins found.</p>"; } else {
    root.innerHTML = "<h2>Plugins</h2><ul>" + data.plugins.map(p => {
      const panels = (p.panels||[]).map(panel => '<a href="/panel/' + encodeURIComponent(p.id) + "/" + panel.entry + '">' + panel.title + "</a>").join(" ");
      const cmds = (p.commands||[]).map(c => "<code>" + c.id + "</code>").join(" ");
      return "<li><b>" + p.name + "</b> <span class='muted'>v" + p.version + " (" + p.state + ")</span><br>" + (p.description||"") + "<br>" + (panels ? "Panels: " + panels + "<br>" : "") + (cmds ? "Commands: " + cmds : "") + "</li>";
    }).join("") + "</ul>";
  }
  const errs = (data.errors||[]).length;
  if (errs) root.innerHTML += "<h2>Errors</h2><pre>" + JSON.stringify(data.errors, null, 2) + "</pre>";
  root.innerHTML += "<h2>Installed</h2><pre>" + JSON.stringify(data.plugins, null, 2) + "</pre>";
</script>`;
        return send(200, html, "text/html; charset=utf-8");
      }

      return send(404, "Not found");
    } catch (error) {
      return send(500, JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), "application/json");
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  return { server, host, port, pluginHost };
};
