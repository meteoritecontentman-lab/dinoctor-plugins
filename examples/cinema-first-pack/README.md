# Cinema First Pack (demo plugin)

This is the **“amazing first plugin”** example for Dinoctor: one command that makes the current shot look directed (camera + mood light + bold title).

## What it does

Command: `make-opening-shot`
- Reads your current project style
- Picks good-looking, *valid* library IDs for that style (camera/light/text preset/animation)
- Applies them to the **current shot** (the shot selected in Dinoctor)
- Adds a bold title text card (default: `WATCH THIS`)

Command: `add-hook-text`
- Adds a second hook line near the bottom (great for Shorts/Reels)

## Prerequisites

- Dinoctor is **installed** and **running**
- Node.js 20+
- This repo (`dinoctor-plugins`) installed (`npm install`)

## Install the plugin (beta flow)

From the repo root:

```bash
mkdir -p ~/Dinoctor/Plugins
cp -R examples/cinema-first-pack ~/Dinoctor/Plugins/cinema-first-pack
```

Verify it’s detected:

```bash
node src/cli.mjs list
```

You should see: `studio.meteorite.cinema-first-pack ...`

## How to record the demo (step-by-step)

### Scene A — “wow in 10 seconds”
1. Open Dinoctor.
2. Open or create a simple project (any style is fine). Put at least **one shot** in the timeline and select it.
3. In a terminal (repo folder), run:

```bash
node src/cli.mjs run studio.meteorite.cinema-first-pack make-opening-shot
```

4. In Dinoctor, scrub/play the shot (or look at the preview). You should see:
- camera move applied
- lighting changed
- a bold title text added

### Scene B — add a hook
Run:

```bash
node src/cli.mjs run studio.meteorite.cinema-first-pack add-hook-text --arg words="YOU WON’T BELIEVE THIS"
```

### Scene C — show it’s a plugin
Run:

```bash
node src/cli.mjs list
```

Say on camera: “This is a plugin folder in `~/Dinoctor/Plugins` with a `manifest.json` and `index.mjs`. It calls Dinoctor through the same local bridge as the MCP server, with permissions declared in the manifest.”

## Troubleshooting

- **“Dinoctor is not running…”**: open Dinoctor first, then retry.
- **No visible change**: make sure you have a shot selected/visible (the plugin edits the current shot context).
- **Text/camera ids don’t match your style**: the plugin tries safe defaults and falls back to the first available IDs from `library`; results vary by style (that’s expected in beta).

## Send this to the Dinoctor owner

Include:
- This folder: `examples/cinema-first-pack/`
- The short pitch: “Plugins are folders with a manifest + JS entry. Host enforces permissions and runs plugins in separate processes, calling Dinoctor via the local bridge.”
- A screen recording of Scene A + B above.
