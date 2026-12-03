---
title: Plugin API
parent: Home
nav_order: 5
---

# Plugin API (`dino`)
{: .no_toc }

## Table of contents
{: .no_toc .text-delta }

1. TOC
{:toc}

---

## Entry point

Your plugin’s `main` file must export a default function:

```js
export default async function activate(dino) {
  return {
    commands: {
      async ping() {
        return { ok: true };
      }
    }
  };
}
```

## Available methods

### Project reads
- `await dino.project.get()` — calls Dinoctor `get_project`
- `await dino.project.shot(args)` — calls Dinoctor `get_shot` (pass through shot selection args)

### Tool calls
- `await dino.call(toolName, args)` — permission-checked call into Dinoctor tools

### Batch edits
- `await dino.edit(changes, options?)` — wraps `edit_project` (requires `project:write`)

### Network
- `await dino.fetch(url, options?)` — HTTPS-only fetch (requires `network`)

### Logging
- `dino.log(...args)` — forwarded to the host logs

### Metadata
- `dino.plugin` — `{ id, dir, dataDir, version }`

## Example: read then edit

```js
export default async function activate(dino) {
  return {
    commands: {
      async nudgeShot() {
        const project = await dino.project.get();
        const shotId = project?.scenes?.[0]?.shots?.[0]?.id;
        if (!shotId) throw new Error("No shots found.");

        await dino.call("set_camera", { shot_id: shotId, move: "push-in", strength: 55 });
        return { ok: true, shotId };
      }
    }
  };
}
```

## Error handling

Throw errors from command handlers; the host returns them to the caller (CLI/UI). Prefer clear, actionable messages.
