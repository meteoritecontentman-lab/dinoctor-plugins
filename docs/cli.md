---
title: CLI
parent: Home
nav_order: 6
---

# CLI
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Commands

Run from the repo:

```bash
node src/cli.mjs <command>
```

### `doctor`
Checks basic environment and shows detected folders/permissions.

```bash
node src/cli.mjs doctor
```

### `list`
Lists discovered plugins and their commands.

```bash
node src/cli.mjs list
```

### `install`
Installs a plugin from a folder or a `.dinoplugin`/`.zip`.

```bash
node src/cli.mjs install /absolute/path/to/plugin-folder
node src/cli.mjs install /absolute/path/to/plugin.dinoplugin
```

### `uninstall`
Removes an installed plugin by id.

```bash
node src/cli.mjs uninstall <plugin-id>
```

### `run`
Runs a plugin command.

```bash
node src/cli.mjs run <plugin-id> <command-id>
```

Pass args:

```bash
node src/cli.mjs run <plugin-id> <command-id> --arg name=value --arg count=2
```

Values are JSON-parsed when possible; otherwise treated as strings.

### `demo`
Prints a quick summary of discovered plugins.

```bash
node src/cli.mjs demo
```

## Typical workflow

1. Open Dinoctor.
2. Install/copy plugins into the Plugins folder (or use `install`).
3. `node src/cli.mjs list`
4. `node src/cli.mjs run ...`
