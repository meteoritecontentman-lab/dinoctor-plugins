# Plugin/Extension System for Dinoctor (short write-up for Sama)

## What I built (POC)
A proof of concept called **dinoctor-plugins** (in `~/dev/dinoctor-plugins`) that treats Dinoctor’s existing MCP bridge as the plugin foundation.

- **Bridge-first**: plugins call the same local HTTP API the MCP server uses (`http://127.0.0.1:<port>/api/agent/call`, port from `~/Library/Application Support/Dinoctor/port`). No Dinoctor source changes needed.
- **Drop-in folders (`~/Dinoctor/Plugins`)**: each plugin is a folder (or `.dinoplugin` zip) with `manifest.json` + `index.mjs`.
- **Permissioned API**: manifest declares permissions (`project:read`, `project:write`, `render`, `media`, `spend`, `network`, `engine:all`). The host classifies each tool call and blocks undeclared actions. A clear “needs permission X” error is shown.
- **Process-isolated runner**: each plugin runs in its own Node child process; plugins can only touch Dinoctor via the host bridge. (This is guardrails + isolation at process level; I note hardening next steps below.)
- **Manifest schema**: JSON Schema for `manifest.json` (commands, panels, presets) so tooling/validation is easy.

I included two example plugins:
- `dev.meteorite.shot-recipe` (mutating): applies a quick “directed setup” to the current shot (place/camera/light + a text) using valid voxel ids from `library`.
- `dev.meteorite.shot-checker` (read-only): reports common issues (no cast, no text, short length, static camera, non-cut transition).

## Why this fits what you said
- “Use MCP as the base”: yes. The plugin SDK is a thin client over the same agent call layer.
- “Sandboxed UI panels”: POC includes a local panel server (`dinoctor-plugin serve`) that serves panel files and relays panel messages to plugin code. The clean long-term move is an app WebView with a restricted message bridge (same idea as CEP/UXP) — this POC is the stepping stone.
- “Drop-in `.dinoplugin` manifest”: done via folders now; `.dinoplugin` is just a zip of the folder (packer included).
- “Custom style/template JSONs”: `contributes.presets` + JSON validation gives a path for style packs/recipe packs.

## Security (honest note)
Process isolation + permission checks are good guardrails, but not a full OS sandbox for Node. I’d harden next with Node permission model / containerization, and later sign plugins + WebView allowlists.

## How to try it
```bash
cd ~/dev/dinoctor-plugins
npm install
npm test
npm run doctor
node src/cli.mjs list
```
Copy examples into `~/Dinoctor/Plugins` and run commands via the CLI (or the panel server). Example:
```bash
mkdir -p ~/Dinoctor/Plugins
cp -R ~/dev/dinoctor-plugins/examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
cp -R ~/dev/dinoctor-plugins/examples/shot-checker ~/Dinoctor/Plugins/shot-checker
node src/cli.mjs list
```

## Repo
I can publish this as a repo (e.g. `meteoritecontentman-lab/dinoctor-plugins`) and open a PR into Dinoctor org if you want. For now it’s local at `~/dev/dinoctor-plugins`.

## Suggested roadmap (if/when you want)
1. Publish/standardize the tool schema endpoint (so plugins can validate tool args).
2. Add a change/event stream (shot/project changed) for panels.
3. App-hosted WebView panels with a restricted bridge (replace the temp HTTP panel server).
4. Preset JSON schemas for “recipe packs” and style packs.

If you share the current MCP tool list/schema (or want me to derive it from the app), I can expand the POC into a real `dinoctor-plugin-sdk` package and a sample panel plugin.
