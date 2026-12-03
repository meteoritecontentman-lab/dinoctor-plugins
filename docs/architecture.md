---
title: Architecture
parent: Home
nav_order: 2
---

# Architecture
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Overview

The system has three layers:

1. **Dinoctor app** — exposes a local agent bridge (HTTP on `127.0.0.1`) and performs the real edits/renders.
2. **Plugin host** (`src/host.mjs`) — discovers plugins, validates manifests, enforces permissions, and routes requests.
3. **Plugin processes** (one per plugin) — run your plugin code in a separate Node.js process with a narrow `dino` API.

## Data flow

```mermaid
flowchart LR
  A["Dinoctor (running)"] <-->|"HTTP /api/agent/call"| B["Plugin host"]
  B <-->|"IPC JSON messages"| C["Plugin child process"]
  C -->|"dino.call / dino.project.*"| B
```

## Key files (in this repo)

| File | Responsibility |
|---|---|
| `src/engine.mjs` | Connects to Dinoctor bridge, reads port file, calls tools |
| `src/manifest.mjs` | Manifest schema validation |
| `src/permissions.mjs` | Tool classification + permission checks |
| `src/host.mjs` | Discovery, install/uninstall, start/stop, command routing |
| `src/runner.mjs` | Spawns plugin child process and mediates `dino` API calls |

## Why process isolation?

Plugins run as separate Node.js processes so the host can:

- enforce permissions before any Dinoctor call,
- isolate crashes,
- control the API surface exposed to plugin authors.

This is **not** the same as a full OS sandbox. See [Security](../security/).

## Ports and discovery

The host discovers the Dinoctor bridge port by reading:

- `DINOCTOR_PORT` (env override), or
- the `port` file in Dinoctor’s app data folder (platform-specific).

If Dinoctor isn’t running or the window isn’t ready, tool calls fail with a clear error.
