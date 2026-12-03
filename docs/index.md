---
title: Home
nav_order: 1
description: Build plugins for Dinoctor using the same local bridge as the official MCP server.
---

# Dinoctor Plugins
{: .fs-9 }

A **bridge-first plugin system** for Dinoctor: install drop-in plugins, enforce permissions, run them in separate processes, and automate the editor through the same local agent API used by the MCP server.
{: .fs-6 .fw-300 }

[Get started](#get-started){: .btn .btn-primary .fs-5 .mb-4 .mb-md-0 .mr-2 }
[View on GitHub](https://github.com/meteoritecontentman-lab/dinoctor-plugins){: .btn .fs-5 .mb-4 .mb-md-0 }

---

## What this is
{: #what-this-is }

Dinoctor already exposes a local HTTP bridge on your machine (used by `dinoctor-mcp`). This project turns that bridge into a **plugin platform**:

- Plugins are folders (or `.dinoplugin` zips) placed in a **Plugins** directory.
- Each plugin declares permissions in `manifest.json`.
- The host starts each plugin in its own Node.js process and forwards only allowed tool calls to Dinoctor.
- You manage plugins with the CLI today; a future Dinoctor app update can embed a native **Plugins** tab.

{: .note }
This is a **beta proof of concept**. It is designed to be safe-by-default for honest plugins, not a hardened OS sandbox yet.

## Get started
{: #get-started }

### Requirements
- Node.js 20+
- Dinoctor installed and running (plugins talk to the live app bridge)

### Install (from source)
```bash
git clone https://github.com/meteoritecontentman-lab/dinoctor-plugins.git
cd dinoctor-plugins
npm install
npm test
```

### Check your system
```bash
node src/cli.mjs doctor
```

## Where plugins live
{: #where-plugins-live }

The default locations are OS-aware:

| Purpose | Default location |
|---|---|
| Plugins | macOS: `~/Dinoctor/Plugins` · Windows: `%USERPROFILE%\Dinoctor\Plugins` · Linux: `~/Dinoctor/Plugins` |
| Plugin data | macOS: `~/Dinoctor/Plugin Data` · Windows: `%USERPROFILE%\Dinoctor\Plugin Data` · Linux: `~/Dinoctor/Plugin Data` |

Override with environment variables:

- `DINOCTOR_PLUGINS` — absolute path to the plugins folder
- `DINOCTOR_PLUGIN_DATA` — absolute path to plugin data root
- `DINOCTOR_HOME` — override Dinoctor’s app-data folder (affects port discovery)

## Try the example plugins
{: #try-examples }

```bash
mkdir -p ~/Dinoctor/Plugins
cp -R examples/shot-checker ~/Dinoctor/Plugins/shot-checker
cp -R examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
cp -R examples/cinema-first-pack ~/Dinoctor/Plugins/cinema-first-pack
node src/cli.mjs list
```

Run commands:

```bash
node src/cli.mjs run dev.meteorite.shot-checker check
node src/cli.mjs run dev.meteorite.shot-recipe apply
node src/cli.mjs run studio.meteorite.cinema-first-pack make-opening-shot
```

## How plugins are used in Dinoctor (important)
{: #how-plugins-are-used }

Today, the plugin system is **external** to the Dinoctor app binary:

1. **You install/manage plugins** with this CLI (or by copying folders into the Plugins directory).
2. **Dinoctor must be running**. Plugins call the local bridge (`127.0.0.1`) that Dinoctor already uses for MCP/automation.
3. **Plugins run commands** that change/read the current project (subject to permissions). Many changes are undoable in Dinoctor like other edits.

### “Can plugins add GUIs inside Dinoctor?”
Not yet, unless the Dinoctor app is modified and rebuilt. A native in-app **Plugins tab** requires changes to the Dinoctor UI (Electron/React) to:

- add a menu entry and panel, and
- either bundle this host or talk to it via a controlled local service.

This repository documents the plugin format and host so that work can be added to Dinoctor later. Until then, use the **CLI** as the supported management path.

## Next pages
{: #next-pages }

- [Architecture](./architecture/) — how the host, runners, and bridge fit together
- [Manifest](./manifest/) — `manifest.json` fields and validation rules
- [Permissions](./permissions/) — permission model and tool classification
- [Plugin API](./plugin-api/) — the `dino` object available inside plugins
- [CLI](./cli/) — commands, flags, and workflows
- [Examples](./examples/) — walk-through of the included plugins
- [Security](./security/) — current guarantees and roadmap
- [Roadmap](./roadmap/) — planned improvements (including in-app Plugins tab)

## Links
{: #links }

- Repository: [meteoritecontentman-lab/dinoctor-plugins](https://github.com/meteoritecontentman-lab/dinoctor-plugins)
- Maintainer write-up: [`WRITEUP_FOR_SAMA.md`](https://github.com/meteoritecontentman-lab/dinoctor-plugins/blob/main/WRITEUP_FOR_SAMA.md)
