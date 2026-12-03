// Local Plugin Manager (Beta) UI server.
// Serves a simple, self-contained manager page and APIs to control plugins.
// This is a beta companion UI (for Meteorite) — not embedded inside the Dinoctor app binary.

import http from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { URL } from "node:url";
import { PluginHost } from "./host.mjs";
import { pluginsRoot, pluginDataRoot } from "./config.mjs";
import { engineUp } from "./engine.mjs";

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

const json = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body, null, 2));
};

export const startPanelServer = async ({ port = 4799, host = "127.0.0.1" } = {}) => {
  mkdirSync(pluginsRoot(), { recursive: true });
  mkdirSync(pluginDataRoot(), { recursive: true });

  const pluginHost = new PluginHost();
  await pluginHost.discover();
  await pluginHost.startAll();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${host}:${port}`);

    try {
      if (url.pathname === "/api/health") {
        const up = await engineUp();
        return json(res, 200, { ok: true, engine: up, pluginsRoot: pluginsRoot(), pluginDataRoot: pluginDataRoot(), platform: process.platform });
      }

      if (url.pathname === "/api/list") {
        const report = pluginHost.list();
        return json(res, 200, { ...report, commands: pluginHost.commands(), panels: pluginHost.panels() });
      }

      if (url.pathname === "/api/reload" && req.method === "POST") {
        await pluginHost.stopAll();
        const report = await pluginHost.discover();
        await pluginHost.startAll();
        return json(res, 200, report);
      }

      if (url.pathname === "/api/install" && req.method === "POST") {
        const { source } = JSON.parse((await readBody(req)) || "{}");
        if (!source || typeof source !== "string") return json(res, 400, { error: "Provide { \"source\": \"/absolute/path/to/plugin-or-zip\" }." });
        const manifest = await pluginHost.install(source);
        await pluginHost.start(manifest.id).catch(() => {});
        return json(res, 200, { ok: true, manifest });
      }

      if (url.pathname === "/api/uninstall" && req.method === "POST") {
        const { id } = JSON.parse((await readBody(req)) || "{}");
        if (!id) return json(res, 400, { error: "Provide { \"id\": \"plugin.id\" }." });
        const result = pluginHost.uninstall(id);
        return json(res, 200, { ok: true, result });
      }

      if (url.pathname === "/api/start" && req.method === "POST") {
        const { id } = JSON.parse((await readBody(req)) || "{}");
        await pluginHost.start(id);
        return json(res, 200, { ok: true });
      }

      if (url.pathname === "/api/stop" && req.method === "POST") {
        const { id } = JSON.parse((await readBody(req)) || "{}");
        await pluginHost.stop(id);
        return json(res, 200, { ok: true });
      }

      if (url.pathname === "/api/command" && req.method === "POST") {
        const { plugin, command, args } = JSON.parse((await readBody(req)) || "{}");
        const value = await pluginHost.runCommand(plugin, command, args ?? {});
        return json(res, 200, { ok: true, value });
      }

      if (url.pathname.startsWith("/panel/")) {
        const rest = decodeURIComponent(url.pathname.slice("/panel/".length));
        const [pluginId, ...parts] = rest.split("/");
        if (!pluginId) {
          res.writeHead(404);
          return res.end("Not found");
        }
        const item = pluginHost.plugins.get(pluginId);
        if (!item) {
          res.writeHead(404);
          return res.end("Unknown plugin");
        }
        const file = path.resolve(item.manifest.dir, ...parts);
        if (!file.startsWith(path.resolve(item.manifest.dir))) {
          res.writeHead(403);
          return res.end("Forbidden");
        }
        if (!existsSync(file) || !file.match(/\.(html|js|mjs|css|json|svg|png|jpg)$/i)) {
          res.writeHead(404);
          return res.end("Not found");
        }
        const bytes = readFileSync(file);
        res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
        return res.end(bytes);
      }

      if (url.pathname === "/") {
        const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dinoctor Plugins — Beta Manager</title>
<style>
  :root{color-scheme:light;--bg:#0b0f14;--card:#121826;--muted:#9fb0c6;--text:#e8eef8;--line:#223049;--accent:#4aa3ff;--ok:#40d39b;--warn:#ffcc66;--bad:#ff6b6b}
  *{box-sizing:border-box} body{margin:0;font:14px/1.5 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;color:var(--text);background:radial-gradient(900px 500px at 20% 0%,#13213a 0%,var(--bg) 55%)}
  a{color:var(--accent)}
  .wrap{max-width:1100px;margin:0 auto;padding:28px 18px}
  .top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
  .h1{font-size:22px;font-weight:700;letter-spacing:-0.02em;margin:0}
  .sub{color:var(--muted);margin-top:6px;max-width:72ch}
  .badge{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--line);border-radius:999px;color:var(--muted);background:rgba(255,255,255,0.02)}
  .grid{display:grid;grid-template-columns:1.1fr 0.9fr;gap:14px;margin-top:18px}
  @media (max-width: 920px){.grid{grid-template-columns:1fr}}
  .card{border:1px solid var(--line);border-radius:14px;background:rgba(18,24,38,0.75);backdrop-filter: blur(8px);padding:16px}
  .card h2{margin:0 0 10px 0;font-size:14px;color:var(--muted);font-weight:650;letter-spacing:0.02em;text-transform:uppercase}
  .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
  button,input{font:inherit}
  button{cursor:pointer;border:1px solid var(--line);background:rgba(255,255,255,0.03);color:var(--text);padding:8px 10px;border-radius:10px}
  button:hover{border-color:#35507a}
  button.primary{background:rgba(74,163,255,0.18);border-color:rgba(74,163,255,0.55)}
  button.danger{background:rgba(255,107,107,0.12);border-color:rgba(255,107,107,0.55)}
  input{width:100%;border:1px solid var(--line);background:rgba(0,0,0,0.25);color:var(--text);padding:10px 10px;border-radius:10px}
  code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace}
  pre{margin:10px 0 0 0;padding:12px;border-radius:12px;border:1px solid var(--line);background:rgba(0,0,0,0.35);overflow:auto}
  .plugins{display:grid;gap:10px}
  .plugin{border:1px solid var(--line);border-radius:12px;padding:12px;background:rgba(0,0,0,0.2)}
  .plugin .title{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .plugin .name{font-weight:700}
  .pill{font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
  .pill.running{border-color:rgba(64,211,155,0.55);color:var(--ok)}
  .pill.stopped{border-color:rgba(255,204,102,0.55);color:var(--warn)}
  .muted{color:var(--muted)}
  .small{font-size:12px}
  .kvs{display:grid;grid-template-columns:160px 1fr;gap:6px 10px;margin-top:8px}
  .kvs div:nth-child(odd){color:var(--muted)}
  .hr{height:1px;background:var(--line);margin:14px 0}
</style>
<div class="wrap">
  <div class="top">
    <div>
      <div class="badge">Beta • For Meteorite only</div>
      <h1 class="h1" style="margin-top:10px;">Dinoctor Plugins — Manager</h1>
      <div class="sub">Manage plugins that extend Dinoctor through the same local bridge used by the MCP server. Plugins live in a folder on your computer and run in separate processes with declared permissions.</div>
    </div>
    <div class="row">
      <button class="primary" id="btnReload">Reload plugins</button>
      <button id="btnHealth">Check Dinoctor</button>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>Plugins</h2>
      <div class="plugins" id="plugins"></div>
      <div class="hr"></div>
      <div class="small muted">Tip: drop plugin folders into the Plugins folder shown on the right, then click “Reload plugins”.</div>
    </div>

    <div class="card">
      <h2>System</h2>
      <div class="kvs" id="sys"></div>
      <div class="hr"></div>
      <h2>Install from path</h2>
      <div class="muted small">Paste an absolute path to a plugin folder or a <code>.dinoplugin</code>/<code>.zip</code> file.</div>
      <div style="margin-top:10px;">
        <input id="installPath" placeholder="/Users/you/path/to/plugin-folder-or.zip">
      </div>
      <div class="row" style="margin-top:10px;">
        <button class="primary" id="btnInstall">Install</button>
      </div>
      <pre id="log" class="small"></pre>
    </div>
  </div>

  <div class="card" style="margin-top:14px;">
    <h2>Notes (Beta)</h2>
    <div class="muted small">
      This is a beta companion manager (not yet embedded inside the Dinoctor app). It controls plugins that talk to the running Dinoctor app via the local bridge. On Windows/Linux/macOS the Plugins folder location is platform-specific and shown above.
    </div>
  </div>
</div>

<script type="module">
  const $ = (id) => document.getElementById(id);
  const log = (msg) => { $('log').textContent = (typeof msg === 'string') ? msg : JSON.stringify(msg, null, 2); };

  async function api(path, opts) {
    const res = await fetch(path, opts);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!res.ok) throw new Error(data.error || data.message || text || ('HTTP ' + res.status));
    return data;
  }

  function renderSys(data) {
    const rows = [
      ['Platform', data.platform || ''],
      ['Dinoctor', data.engine?.page ? ('Open (port ' + data.engine.port + ')') : (data.engine?.engine ? 'Engine running, window closed' : 'Not open')],
      ['Plugins folder', data.pluginsRoot || ''],
      ['Plugin data', data.pluginDataRoot || ''],
    ];
    $('sys').innerHTML = rows.map(([k,v]) => '<div>' + k + '</div><div><code>' + String(v).replaceAll('<','&lt;') + '</code></div>').join('');
  }

  function renderPlugins(list) {
    const el = $('plugins');
    if (!list.plugins?.length) {
      el.innerHTML = '<div class="muted">No plugins found yet.</div>';
      return;
    }
    el.innerHTML = list.plugins.map(p => {
      const cmds = (p.commands||[]).map(c => '<button data-run="' + p.id + '::' + c.id + '">' + c.title + '</button>').join(' ');
      const panels = (p.panels||[]).map(panel => '<a href="/panel/' + encodeURIComponent(p.id) + '/' + encodeURIComponent(panel.entry) + '" target="_blank" rel="noreferrer">' + panel.title + '</a>').join(' ');
      return '<div class="plugin">' +
        '<div class="title">' +
          '<div><div class="name">' + p.name + ' <span class="muted small">v' + p.version + '</span></div>' +
          '<div class="muted small">' + (p.description||'') + '</div></div>' +
          '<div class="pill ' + (p.state === 'running' ? 'running' : 'stopped') + '">' + p.state + '</div>' +
        '</div>' +
        '<div class="small muted" style="margin-top:8px;">ID: <code>' + p.id + '</code></div>' +
        '<div class="small muted" style="margin-top:4px;">Permissions: ' + (p.permissions||[]).map(x => '<code>' + x + '</code>').join(' ') + '</div>' +
        '<div class="row" style="margin-top:10px;">' +
          (p.state === 'running' ? '<button data-stop="' + p.id + '">Stop</button>' : '<button data-start="' + p.id + '">Start</button>') +
          '<button class="danger" data-uninstall="' + p.id + '">Uninstall</button>' +
        '</div>' +
        (cmds ? '<div class="row" style="margin-top:10px;">' + cmds + '</div>' : '') +
        (panels ? '<div class="muted small" style="margin-top:10px;">Panels: ' + panels + '</div>' : '') +
      '</div>';
    }).join('');

    el.querySelectorAll('[data-start]').forEach(btn => btn.onclick = async () => {
      try { await api('/api/start', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: btn.dataset.start }) }); await refresh(); }
      catch (e) { log(String(e.message||e)); }
    });
    el.querySelectorAll('[data-stop]').forEach(btn => btn.onclick = async () => {
      try { await api('/api/stop', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: btn.dataset.stop }) }); await refresh(); }
      catch (e) { log(String(e.message||e)); }
    });
    el.querySelectorAll('[data-uninstall]').forEach(btn => btn.onclick = async () => {
      const id = btn.dataset.uninstall;
      if (!confirm('Uninstall ' + id + '? This deletes the plugin folder from your Plugins directory.')) return;
      try { await api('/api/uninstall', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id }) }); await refresh(); }
      catch (e) { log(String(e.message||e)); }
    });
    el.querySelectorAll('[data-run]').forEach(btn => btn.onclick = async () => {
      const [plugin, command] = btn.dataset.run.split('::');
      try {
        log('Running ' + plugin + '.' + command + ' …');
        const out = await api('/api/command', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ plugin, command, args: {} }) });
        log(out);
      } catch (e) { log(String(e.message||e)); }
    });
  }

  async function refresh() {
    const [list, health] = await Promise.all([api('/api/list'), api('/api/health')]);
    renderPlugins(list);
    renderSys(health);
  }

  $('btnReload').onclick = async () => { try { await api('/api/reload', { method:'POST' }); await refresh(); } catch (e) { log(String(e.message||e)); } };
  $('btnHealth').onclick = async () => { try { renderSys(await api('/api/health')); } catch (e) { log(String(e.message||e)); } };
  $('btnInstall').onclick = async () => {
    const source = $('installPath').value.trim();
    if (!source) return log('Enter a path first.');
    try {
      log('Installing from: ' + source);
      const out = await api('/api/install', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ source }) });
      log(out);
      await refresh();
    } catch (e) { log(String(e.message||e)); }
  };

  refresh().catch(e => log(String(e.message||e)));
</script>
</html>`;
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(html);
      }

      res.writeHead(404);
      res.end("Not found");
    } catch (error) {
      return json(res, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  return { server, host, port, pluginHost };
};
