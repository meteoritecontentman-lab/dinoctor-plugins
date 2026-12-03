---
title: Examples
parent: Home
nav_order: 7
---

# Examples
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Included examples

The repository includes two example plugins under `examples/`:

- `shot-checker` — read-only checks for the current shot
- `shot-recipe` — applies a small “directed setup” to the current shot

## Install examples locally

```bash
mkdir -p ~/Dinoctor/Plugins
cp -R examples/shot-checker ~/Dinoctor/Plugins/shot-checker
cp -R examples/shot-recipe ~/Dinoctor/Plugins/shot-recipe
node src/cli.mjs list
```

## Run

```bash
node src/cli.mjs run dev.meteorite.shot-checker check
node src/cli.mjs run dev.meteorite.shot-recipe apply
```

## What to look for

- Permissions are declared in each example’s `manifest.json`.
- Commands are defined in `contributes.commands`.
- Plugin logic lives in `index.mjs` and calls Dinoctor via `dino.call(...)`.
