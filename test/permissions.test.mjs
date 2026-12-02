import test from "node:test";
import assert from "node:assert/strict";
import { classifyTool, hasPermission, PermissionError } from "../src/permissions.mjs";
import { validateManifest } from "../src/manifest.mjs";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("classifyTool marks read tools as project:read", () => {
  const c = classifyTool("get_project", {});
  assert.deepEqual(c.permissions, ["project:read"]);
  assert.equal(c.read, true);
});

test("classifyTool marks set_camera as project:write", () => {
  const c = classifyTool("set_camera", { move: "push-in" });
  assert.deepEqual(c.permissions, ["project:write"]);
  assert.equal(c.read, false);
});

test("classifyTool marks render status as read, start as render permission", () => {
  assert.deepEqual(classifyTool("render", { action: "status" }).permissions, ["project:read"]);
  assert.deepEqual(classifyTool("render", {}).permissions, ["render"]);
});

test("classifyTool marks generate_picture make as spend+media", () => {
  const c = classifyTool("generate_picture", { action: "make", kind: "character" });
  assert.ok(c.permissions.includes("spend"));
  assert.ok(c.permissions.includes("media"));
});

test("classifyTool unknown tools require engine:all", () => {
  const c = classifyTool("some_new_tool_ever", {});
  assert.equal(c.unknown, true);
  assert.deepEqual(c.permissions, ["engine:all"]);
});

test("hasPermission allows engine:all to satisfy any", () => {
  const manifest = { id: "x", permissions: ["engine:all"] };
  assert.equal(hasPermission(manifest, "project:read"), true);
  assert.equal(hasPermission(manifest, "spend"), true);
});

test("validateManifest rejects bad id", () => {
  const dir = mkdtempSync(join(tmpdir(), "dino-"));
  const main = join(dir, "index.mjs");
  writeFileSync(main, "export default function activate(){}");
  assert.throws(
    () =>
      validateManifest(
        {
          id: "Bad_ID",
          name: "Bad",
          version: "1.0.0",
          apiVersion: 1,
          permissions: ["project:read"],
          main: "index.mjs",
        },
        dir,
      ),
    /id/i,
  );
});

test("validateManifest accepts a minimal valid manifest", () => {
  const dir = mkdtempSync(join(tmpdir(), "dino-"));
  writeFileSync(join(dir, "index.mjs"), "export default function activate(){}");
  const manifest = validateManifest(
    {
      id: "dev.test.ok",
      name: "OK Plugin",
      version: "0.1.0",
      apiVersion: 1,
      permissions: ["project:read", "project:write"],
      main: "index.mjs",
      contributes: { commands: [{ id: "run", title: "Run" }] },
    },
    dir,
  );
  assert.equal(manifest.id, "dev.test.ok");
  assert.equal(manifest.permissions.length, 2);
});
