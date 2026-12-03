---
title: Security
parent: Home
nav_order: 8
---

# Security
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Current model (beta)

- **Permission declarations** are required in `manifest.json`.
- **Host enforcement** blocks tool calls that are not permitted.
- **Process isolation** runs each plugin in its own Node.js process.
- **Local-only bridge**: the host talks to Dinoctor on `127.0.0.1`.

## What this does not guarantee

- It is not a hardened OS sandbox.
- A malicious plugin running as your user could still do things Node allows unless additional OS-level restrictions are added.

## Recommended hardening roadmap

1. Run plugin processes with Node permission model (`--permission`) scoped to plugin data dirs.
2. Add plugin signing and integrity verification.
3. Add in-app WebView panels with strict allowlists (if/when Dinoctor embeds a plugin UI).
4. Publish a stable tool schema endpoint so plugins can validate args before calling.
