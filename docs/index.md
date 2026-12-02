# Dinoctor Plugin System (POC)

A lightweight plugin/extension system for **Dinoctor**, built on top of Dinoctor’s local MCP bridge (`/api/agent/call` on `127.0.0.1`). This lets you package plugins that read and change Dinoctor projects through the same tools the official MCP server uses.

- Repo: [github.com/meteoritecontentman-lab/dinoctor-plugins](https://github.com/meteoritecontentman-lab/dinoctor-plugins)
- Status: proof of concept (process-isolated runners + permission checks + example plugins)

## Quick links
- [Getting started](#getting-started)
- [Manifest format](#manifest-format)
- [Permissions](#permissions)
- [Examples](#examples)
- [Security notes](#security-notes)

## Getting started

Requirements: Node.js 20+, Dinoctor open (the bridge is local).

```bash
git clone https://github.com/meteoritecontentman-lab/dinoctor-plugins.git
cd dinoctor-plugins
npm install
npm test
node src/cli.mjs doctor
```

Install example plugins into your local plugins folder (`~/Dinoctor/Plugins`):

```bash
mkdir -p ~/Dinoctor/Plugins
cp -R examples/shot-checker ~/Dinoctor/Plugins/shot-checker
cp -R examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
node src/cli.mjs list
```

Run the local panel server (stand-in for WebView panels):

```bash
node src/cli.mjs serve
# open http://127.0.0.1:4799
```

## Manifest format

Each plugin is a folder containing `manifest.json` and a main entry (default `index.mjs`).

Minimal example:

```json
{
  "id": "dev.meteorite.shot-recipe",
  "name": "Shot Recipe",
  "version": "0.1.0",
  "apiVersion": 1,
  "permissions": ["project:read", "project:write"],
  "main": "index.mjs",
  "contributes": {
    "commands": [{ "id": "apply", "title": "Apply recipe", "mutates": true }]
  }
}
```

See `schema/manifest.schema.json` in the repo.

## Permissions

- `project:read` — read project, shots, styles, libraries
- `project:write` — change the project (undoable in Dinoctor)
- `render` — start/cancel renders
- `media` — import/upload/replace media
- `spend` — actions that may cost money/credits (AI pictures, voices, style jobs)
- `network` — outbound HTTPS requests (host enforces HTTPS-only in current POC)
- `engine:all` — call any tool (escape hatch for future tools)

The host classifies tool calls and blocks anything not declared.

## Examples

- **shot-checker** (`project:read`): reports common shot issues (no cast, no text, short length, static camera).
- **shot-recipe** (`project:read`, `project:write`): applies a simple directed setup to the current shot using valid library ids.

## Security notes

This POC uses process isolation + permission checks (guardrails). It is **not** a hardened OS sandbox yet. Recommended next steps: Node permission model (`--permission`) scoped to plugin data dirs, signed plugins, and app-hosted WebView panels with allowlisted bridges.

## Write-up for Dinoctor maintainers

See [`WRITEUP_FOR_SAMA.md`](https://github.com/meteoritecontentman-lab/dinoctor-plugins/blob/main/WRITEUP_FOR_SAMA.md) in the repo.
