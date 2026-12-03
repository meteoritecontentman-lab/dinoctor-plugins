# Beta install (Meteorite only, not for release)

This is a **beta** of the Dinoctor plugin system. It is **for you only** right now — do **not** distribute it.

## What this beta is (today)
- A **cross-platform** Node.js host + **local manager UI** (runs on macOS, Windows, Linux).
- Plugins are installed into the OS-specific **Plugins folder**:
  - macOS: `~/Dinoctor/Plugins`
  - Windows: `%USERPROFILE%\Dinoctor\Plugins` (i.e. `C:\Users\<you>\Dinoctor\Plugins`)
  - Linux: `~/Dinoctor/Plugins` (or `$DINOCTOR_PLUGINS`)
- Plugin data: `~/Dinoctor/Plugin Data` (or `$DINOCTOR_PLUGIN_DATA`)
- The manager UI talks to the running Dinoctor app through the same local bridge (`127.0.0.1` + port file). It does **not** require changing Dinoctor’s app code.

## Install (beta)
From this repo:
```bash
npm install
node scripts/beta-install.mjs
```

## Run the manager UI (“Plugins manager”, beta)
```bash
node src/cli.mjs serve
```
Open: http://127.0.0.1:4799

What you can do there:
- See detected plugins, states, permissions, commands
- Start/stop plugins
- Install from a local folder or `.dinoplugin`/`.zip`
- Reload plugins after adding files manually

## “Add a Plugins tab inside Dinoctor” (what’s needed in the app)
To have a real **Plugins tab in Dinoctor’s top menu/UI inside the app**, Dinoctor’s Electron/React UI (in `app-src`) must be edited and the app rebuilt. Concretely:
- Add a menu entry in `src/picker/TopMenu.tsx` (dispatch a new panel, e.g. `plugins`) and render a panel (similar to Settings/Connect AI).
- Add a panel component that calls a small local service (the manager API) or embeds the manager URL in a WebView.
- Package and ship that build. This is **not** done by this repo yet (this repo is the external beta manager + host library).

If you want, I can draft the exact patch for `TopMenu.tsx` and a minimal `PluginsPanel.tsx` that points to `http://127.0.0.1:4799` (or talks to a bundled host), but applying it requires building/releasing a Dinoctor app update.

## Cross-platform notes
- The host uses `os.homedir()` and standard per-OS app/data paths. No macOS-only APIs are used.
- Node.js 20+ is required on all platforms.
- Dinoctor must be running for plugins to control the app (bridge is local to the machine).
