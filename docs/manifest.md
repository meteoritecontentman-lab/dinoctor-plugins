---
title: Manifest
parent: Home
nav_order: 3
---

# Manifest (`manifest.json`)
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Location

Each plugin is a folder that contains:

```
my-plugin/
  manifest.json
  index.mjs
  (optional files: panel assets, presets, etc.)
```

Install by copying that folder into your Plugins directory, or by installing a `.dinoplugin`/`.zip` that unpacks to the same structure.

## Minimal example

```json
{
  "id": "dev.example.hello",
  "name": "Hello Plugin",
  "version": "0.1.0",
  "apiVersion": 1,
  "permissions": ["project:read"],
  "main": "index.mjs",
  "contributes": {
    "commands": [
      { "id": "ping", "title": "Ping", "mutates": false }
    ]
  }
}
```

## Fields

| Field | Required | Notes |
|---|---:|---|
| `id` | yes | Reverse-DNS style recommended (lowercase, numbers, `. _ -`) |
| `name` | yes | Human-friendly name |
| `version` | yes | Semver-like `x.y.z` |
| `apiVersion` | yes | Currently `1` |
| `description` | no | Short summary |
| `author` | no | String |
| `license` | no | String |
| `permissions` | yes | Array of permission strings |
| `main` | yes | Entry file inside the plugin folder (e.g. `index.mjs`) |
| `contributes.commands` | no | Commands shown to users and runnable via CLI |
| `contributes.panels` | no | Reserved for future in-app UI panels |
| `contributes.presets` | no | Reserved for preset packs |

## Validation

Manifests are validated by the host. Common failures:

- invalid `id` format
- wrong `apiVersion`
- `main` points outside the plugin folder
- unknown permissions
- duplicate command ids

See `schema/manifest.schema.json` in the repository for the machine-readable schema.
