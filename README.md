# Dinoctor Plugin System (POC)

A lightweight plugin/extension system for **Dinoctor**, built on top of Dinoctor's existing local MCP bridge. This is a proof of concept: it shows the shape of an API+SDK approach without touching Dinoctor's source code.

> Dinoctor is a video editor app. Plugins talk to the running app through the same local HTTP bridge the official MCP server uses (`127.0.0.1:<port>/api/agent/call`) ([dinoctor-mcp](https://github.com/Dinoctor/dinoctor-mcp)).

## Why this design (mapped to your email)

- **Leverage the existing MCP bridge**: plugins call the exact same tools the AI uses (`get_project`, `set_camera`, `set_text`, etc.). No separate C++ SDK needed.
- **Sandboxed execution (process isolation)**: each plugin runs in its own Node.js child process with a narrow `dino` API. Plugins cannot call Dinoctor directly; every call is checked by the host against declared permissions.
- **Drop-in manifest format**: plugins live in `~/Dinoctor/Plugins/<plugin-id>/` with a `manifest.json` (like `.dinoplugin` folders/zips). Install by dropping a folder or a `.dinoplugin` (zip) in.
- **Custom style/template JSONs**: the structure of manifest + contributed commands/panels/presets is JSON-schema validated. Style/template JSONs can be shared as plugin presets.

This is not an Electron/WebView panel host yet (the POC uses a tiny local HTTP page for “panels”). The UI panel idea is still the right next step: load HTML/JS inside a WebView and have it call the host API.

## Install / run (POC)

Requirements: Node 20+, and Dinoctor open (the bridge only works while Dinoctor is running).

```bash
cd ~/dev/dinoctor-plugins
npm install
npm test
npm run doctor
```

Discover and list plugins (from `~/Dinoctor/Plugins`):

```bash
npm run demo
node src/cli.mjs list
```

Start the local panel server:

```bash
node src/cli.mjs serve
# open http://127.0.0.1:4799
```

## Manifest (`manifest.json`)

```json
{
  "id": "dev.meteorite.shot-recipe",
  "name": "Shot Recipe",
  "version": "0.1.0",
  "apiVersion": 1,
  "description": "One-click directed setup for the current shot.",
  "author": "Meteorite",
  "license": "MIT",
  "permissions": ["project:read", "project:write"],
  "main": "index.mjs",
  "contributes": {
    "commands": [
      { "id": "apply", "title": "Apply recipe", "mutates": true }
    ],
    "panels": [
      { "id": "ui", "title": "Recipe Panel", "entry": "panel/index.html" }
    ],
    "presets": [
      { "id": "default", "title": "Default recipe", "file": "presets/default.json" }
    ]
  }
}
```

### Permissions (guardrails)

- `project:read`: read project, shots, styles, libraries
- `project:write`: change the project (undoable in Dinoctor)
- `render`: start/cancel renders
- `media`: import/upload/replace media
- `spend`: actions that can cost money/credits (AI pictures, voices, style jobs)
- `network`: outbound HTTPS requests (blocked in this POC if you want it; the host allows only HTTPS)
- `engine:all`: call any tool (escape hatch for future tools)

The host classifies tools to the smallest permission needed and blocks calls that are not declared.

## Plugin API (what a plugin receives)

A plugin exports a default `activate(dino)` function:

```js
export default async function activate(dino) {
  return {
    commands: {
      async apply(args) {
        const project = await dino.project.get();
        await dino.call("set_camera", { move: "push-in", strength: 60 });
        return { ok: true, style: project.style };
      }
    }
  };
}
```

Available to plugins:
- `dino.project.get()` / `dino.project.shot({...})`
- `dino.call(toolName, args)` (permission-checked)
- `dino.edit(changes, options)` (wraps `edit_project`, requires `project:write`)
- `dino.fetch(url, options)` (HTTPS only, requires `network`)
- `dino.log(...)`, `dino.plugin.*`

## Security model (important)

This POC uses **process isolation + permission checks**, not a full OS sandbox. A malicious plugin running in Node can still do things the Node process can do unless you add `--permission` or containerization. So treat this as:

- **Safety rail for honest plugins** (prevents accidental overreach, makes intent visible)
- **Not a hardened sandbox** yet (next step: run the child with Node’s permission model or a container)

Next hardening steps I recommend:
1. Launch runners with `node --permission --allow-fs-read=... --allow-fs-write=<pluginDataDir> ...`
2. For “panel” HTML/JS, use a real WebView and a strict message bridge (no direct engine access from the web page)
3. Sign/verify plugins and add a manifest hash

## Where this lives

- GitHub: https://github.com/meteoritecontentman-lab/dinoctor-plugins
- GitHub Pages docs: https://meteoritecontentman-lab.github.io/dinoctor-plugins/
- Local source (POC): `~/dev/dinoctor-plugins`
- Example plugins: `examples/shot-recipe`, `examples/shot-checker`
- Schema: `schema/manifest.schema.json`

## Example: copy examples into your Plugins folder

```bash
mkdir -p ~/Dinoctor/Plugins
cp -R ~/dev/dinoctor-plugins/examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
cp -R ~/dev/dinoctor-plugins/examples/shot-checker ~/Dinoctor/Plugins/shot-checker
node src/cli.mjs list
```

## Suggested “next steps” for Dinoctor (for Sama)

1. **Keep MCP as the plugin base** (you already have it). Document the tool list + args as the stable plugin API.
2. **Add a host API endpoint** (optional but nice): `GET /api/agent/tools` returns the tool schema list so plugins can validate calls.
3. **Add a “plugin events” channel** (optional): SSE events when the active shot/project changes, so panels update.
4. **WebView panels**: let the app load a local panel URL and talk over a restricted bridge (message + allowlisted commands). This POC’s panel server is the stand-in.
5. **Presets as JSON packages**: standardize a JSON schema for “recipe packs” (camera/light/text/place combos). The `contributes.presets` field is the hook.
