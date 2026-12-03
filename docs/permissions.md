---
title: Permissions
parent: Home
nav_order: 4
---

# Permissions
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Why permissions exist

Permissions make plugin intent explicit and allow the host to block calls that were not declared.

{: .warning }
Permissions are guardrails for honest plugins. They are not a substitute for OS-level sandboxing.

## Permission list

| Permission | Allows |
|---|---|
| `project:read` | Read project, shots, styles, libraries |
| `project:write` | Modify the project (undoable in Dinoctor) |
| `render` | Start/cancel renders |
| `media` | Import/upload/replace media |
| `spend` | Actions that may cost money/credits (AI images, voices, style jobs, etc.) |
| `network` | Outbound HTTPS requests via `dino.fetch` (host enforces HTTPS-only) |
| `engine:all` | Call any tool (escape hatch for future/new tools) |

## How tool calls are classified (high level)

The host classifies calls to decide the minimum permission required:

- `get_project`, `get_shot`, `library`, `list_styles`, … → `project:read`
- `set_*`, `add_*`, `edit_project`, and most editors → `project:write`
- `render` with `action: "status"` → `project:read`, otherwise → `render`
- `generate_picture`: status/list → `project:read`, generation → `spend` + `media`
- Unknown tools → require `engine:all`

## Best practice

Request the smallest set of permissions that matches your commands. If you only read, do not request `project:write`.
