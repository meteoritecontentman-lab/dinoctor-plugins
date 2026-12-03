# Dinoctor Plugin System

**Bridge-first plugins for Dinoctor**, built on the same local agent bridge used by the official [Dinoctor MCP](https://github.com/Dinoctor/dinoctor-mcp). Package repeatable workflows as drop-in plugins with permissions, process isolation, and a clear manifest.

<div style="display:flex;flex-wrap:wrap;gap:12px;margin:16px 0 8px 0;">
  <a href="https://github.com/meteoritecontentman-lab/dinoctor-plugins" style="text-decoration:none;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font-weight:600;">View on GitHub</a>
  <a href="https://github.com/meteoritecontentman-lab/dinoctor-plugins/blob/main/WRITEUP_FOR_SAMA.md" style="text-decoration:none;padding:10px 14px;border-radius:10px;background:#0b62d6;color:#fff;font-weight:600;">Read the write-up (for maintainers)</a>
  <a href="https://github.com/meteoritecontentman-lab/dinoctor-plugins/archive/refs/heads/main.zip" style="text-decoration:none;padding:10px 14px;border-radius:10px;border:1px solid #ccc;color:#111;font-weight:600;">Download ZIP</a>
</div>

> **Status:** Proof of concept. Guardrails + process isolation today; hardening roadmap below.

---

## Table of contents
- [Why this exists](#why-this-exists)
- [What you get](#what-you-get)
- [How it works (architecture)](#how-it-works-architecture)
- [Quick start](#quick-start)
- [Install plugins](#install-plugins)
- [Manifest reference](#manifest-reference)
- [Permissions model](#permissions-model)
- [Plugin API (`dino`)](#plugin-api-dino)
- [Examples](#examples)
- [CLI reference](#cli-reference)
- [Security model](#security-model)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Contributing](#contributing)

---

## Why this exists

Dinoctor already exposes a **local agent bridge** (the same one the MCP server uses). That means you can build plugins **without touching Dinoctor’s source**:

- Plugins call the same tools an AI would call (`get_project`, `set_camera`, `set_text`, …).
- Users install plugins by dropping a folder into `~/Dinoctor/Plugins`.
- The host enforces **declared permissions** and runs plugins in **separate processes**.

This repo is a concrete POC that turns that idea into a working system.

---

## What you get

- **Bridge client**: talks to `http://127.0.0.1:<port>/api/agent/call` using the port stored by Dinoctor (`~/Library/Application Support/Dinoctor/port`).
- **Plugin host**: discovers plugins, validates manifests, starts/stops runners.
- **Permission enforcement**: tool calls are classified and blocked if not declared.
- **Process isolation**: each plugin runs in its own Node.js child process and only accesses Dinoctor via the host.
- **Examples**:
  - `shot-checker` (read-only report)
  - `shot-recipe` (mutating “directed setup” for the current shot)
- **Local panel server**: a temporary HTTP UI to list plugins and trigger commands (stand-in for app WebView panels).

---

## How it works (architecture)

```
┌──────────────────────────────┐
│  Dinoctor (running app)      │
│  - local HTTP bridge         │
│  - /api/agent/hello          │
│  - /api/agent/call           │
└──────────────┬───────────────┘
               │ 127.0.0.1 only
┌──────────────▼───────────────┐
│  dinoctor-plugins Host       │
│  - discovers manifests       │
│  - enforces permissions      │
│  - routes tool calls         │
└──────────────┬───────────────┘
               │ JSON messages (IPC)
┌──────────────▼───────────────┐
│  Plugin process (child)      │
│  - calls dino.call(...)      │
│  - no direct engine access   │
└──────────────────────────────┘
```

**Design goals**
- Keep Dinoctor unchanged.
- Make permissions explicit and reviewable.
- Make plugins shareable as folders or `.dinoplugin` zips.

---

## Quick start

### Requirements
- Node.js **20+**
- Dinoctor installed and **running** (bridge only works when the app is open)

### Install
```bash
git clone https://github.com/meteoritecontentman-lab/dinoctor-plugins.git
cd dinoctor-plugins
npm install
```

### Verify
```bash
npm test
node src/cli.mjs doctor
```

---

## Install plugins

### Option A: copy example plugins (fastest)
```bash
mkdir -p ~/Dinoctor/Plugins
cp -R examples/shot-checker ~/Dinoctor/Plugins/shot-checker
cp -R examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
node src/cli.mjs list
```

### Option B: install from a folder or `.dinoplugin`
```bash
node src/cli.mjs install /path/to/some-plugin-folder
node src/cli.mjs install /path/to/plugin.dinoplugin
```

### Uninstall
```bash
node src/cli.mjs uninstall <plugin-id>
```

---

## Manifest reference

Each plugin folder must include `manifest.json`.

### Example
```json
{
  "id": "dev.meteorite.shot-recipe",
  "name": "Shot Recipe",
  "version": "0.1.0",
  "apiVersion": 1,
  "description": "Apply a clean directed setup to the current shot.",
  "author": "Meteorite",
  "license": "MIT",
  "permissions": ["project:read", "project:write"],
  "main": "index.mjs",
  "contributes": {
    "commands": [
      {
        "id": "apply",
        "title": "Apply recipe to current shot",
        "description": "Sets camera, light, place, and a text.",
        "mutates": true,
        "params": {
          "styleHint": { "type": "string", "required": false, "description": "Optional hint for future use." }
        }
      }
    ],
    "panels": [
      { "id": "ui", "title": "Recipe Panel", "entry": "panel/index.html", "width": 420, "height": 560 }
    ],
    "presets": [
      { "id": "default", "title": "Default recipe", "file": "presets/default.json" }
    ]
  }
}
```

### Notes
- `id` should be reverse-DNS style (e.g. `dev.yourname.pluginname`).
- `apiVersion` is currently `1`.
- `contributes.commands` are callable via CLI and (soon) via UI panels.

---

## Permissions model

Permissions are declared up front and enforced by the host.

| Permission | What it allows |
|---|---|
| `project:read` | Read project, shots, styles, libraries |
| `project:write` | Change the project (undoable in Dinoctor) |
| `render` | Start/cancel renders |
| `media` | Import/upload/replace media |
| `spend` | Actions that may cost money/credits (AI pictures, voices, style jobs) |
| `network` | Outbound HTTPS requests (host currently enforces HTTPS-only) |
| `engine:all` | Call any tool (escape hatch for new tools) |

### How classification works (high level)
- `get_project`, `get_shot`, `library`, `list_styles`, … → `project:read`
- `set_*`, `add_*`, `edit_project`, … → `project:write`
- `render` with `action: "status"` → `project:read`, otherwise → `render`
- `generate_picture` status/list → `project:read`, make/generate → `spend + media`
- Unknown tools → requires `engine:all`

If a plugin calls something it doesn’t have permission for, the host returns a clear error like:
> “Plugin \”...\” needs the \”project:write\” permission to call set_camera…”

---

## Plugin API (`dino`)

Plugins export a default `activate(dino)` function and return command handlers.

```js
export default async function activate(dino) {
  dino.log("Hello from my plugin!");

  return {
    commands: {
      async apply(args) {
        const project = await dino.project.get();
        await dino.call("set_camera", { move: "push-in", strength: 60, wiggle: 0.5 });

        // Optional: batch edits (project:write)
        // await dino.edit([{ op: "replace", path: "/scenes/0/shots/0/seconds", value: 4 }]);

        return { ok: true, style: project?.style };
      }
    }
  };
}
```

### Available methods
- `dino.project.get()` → calls `get_project`
- `dino.project.shot({ shotId? , scene?, shot? })` → calls `get_shot`
- `dino.call(toolName, args)` → permission-checked call into Dinoctor
- `dino.edit(changes, options?)` → wraps `edit_project` (requires `project:write`)
- `dino.fetch(url, options?)` → HTTPS-only fetch (requires `network`)
- `dino.log(...args)` → forwarded to host logs
- `dino.plugin.*` → `{ id, dir, dataDir, version }`

---

## Examples

### `shot-checker` (read-only)
Checks the current shot for common issues:
- missing/short/long duration
- no cast
- no text
- static camera
- non-cut transition

### `shot-recipe` (mutates)
Applies a quick “directed” baseline to the current shot:
- sets a place/camera/light (style-aware in a real plugin; demo uses voxel-safe ids)
- adds a short punchy text

Try them:
```bash
node src/cli.mjs list
node src/cli.mjs run dev.meteorite.shot-checker check
node src/cli.mjs run dev.meteorite.shot-recipe apply
```

---

## CLI reference

```bash
node src/cli.mjs doctor
node src/cli.mjs list
node src/cli.mjs install <folder-or-.dinoplugin>
node src/cli.mjs uninstall <plugin-id>
node src/cli.mjs run <plugin-id> <command-id> [--arg name=value ...]
node src/cli.mjs serve
```

Notes:
- `--arg` values are JSON-parsed if possible; otherwise treated as strings.
- `serve` starts a local panel server at `http://127.0.0.1:4799` by default.

---

## Security model

**Current (POC):**
- Permission declarations + host enforcement
- Plugins run in separate Node.js processes
- Engine access only through the host bridge

**Not yet:**
- A full OS sandbox
- Signed/trusted plugin verification
- App-hosted WebView panels with strict allowlists (the current panel server is a temporary stand-in)

**Recommended hardening roadmap:**
1. Run plugin processes with Node permission model (`--permission`) scoped to plugin data directories.
2. Add plugin signing + integrity checks.
3. Implement real WebView panels in Dinoctor with a restricted message bridge.
4. Add a tool schema endpoint (e.g. `GET /api/agent/tools`) so plugins can validate arguments.

---

## Roadmap

- [ ] Stable “plugin API version 2” guidelines (tool schema publishing)
- [ ] Event stream for panel updates (project/shot changed)
- [ ] Real WebView panel support (app-hosted)
- [ ] Preset pack standards (`contributes.presets`) for recipe/style packs
- [ ] Stronger sandboxing + signing

---

## FAQ

### Does this require Dinoctor source code?
No. It uses the existing local agent bridge.

### Where are plugins stored?
Default: `~/Dinoctor/Plugins`

### Where can plugins write data?
Default: `~/Dinoctor/Plugin Data/<plugin-id>/` (recommended convention; enforced more strictly after hardening).

### Can plugins spend money/credits?
Only if they declare `spend` and only through tools that trigger paid actions. The host will block undeclared usage.

---

## Contributing

PRs welcome. If you’re proposing changes that affect the manifest schema or permissions, please open an issue first so we can keep the API stable.

**Repo:** https://github.com/meteoritecontentman-lab/dinoctor-plugins
