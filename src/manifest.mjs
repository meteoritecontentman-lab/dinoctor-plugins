// Reading and checking manifest.json. No dependencies: a plugin author can run this anywhere.

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { PERMISSIONS } from "./permissions.mjs";

export const API_VERSION = 1;

const ID = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const COMMAND_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const PARAM_TYPES = new Set(["string", "number", "boolean", "json"]);

export class ManifestError extends Error {
  constructor(file, errors) {
    super(`Invalid plugin manifest${file ? ` at ${file}` : ""}:\n- ${errors.join("\n- ")}`);
    this.name = "ManifestError";
    this.code = "E_MANIFEST";
    this.errors = errors;
  }
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const inside = (root, relative) => {
  if (typeof relative !== "string" || !relative.trim()) return null;
  if (path.isAbsolute(relative)) return null;
  const resolved = path.resolve(root, relative);
  return resolved === root || resolved.startsWith(root + path.sep) ? resolved : null;
};

export const validateManifest = (raw, dir = process.cwd(), file = "manifest.json") => {
  const errors = [];
  if (!isObject(raw)) throw new ManifestError(file, ["The manifest must be a JSON object."]);

  if (!ID.test(String(raw.id ?? ""))) errors.push('"id" must be 2-64 lowercase letters, numbers, dots, dashes or underscores (like "com.meteorite.caption-fit").');
  if (typeof raw.name !== "string" || !raw.name.trim() || raw.name.length > 60) errors.push('"name" must be 1-60 characters.');
  if (!VERSION.test(String(raw.version ?? ""))) errors.push('"version" must look like "1.0.0".');
  if (raw.apiVersion !== API_VERSION) errors.push(`"apiVersion" must be ${API_VERSION}.`);
  if (typeof raw.description === "string" && raw.description.length > 400) errors.push('"description" must be 400 characters or fewer.');
  if (raw.author !== undefined && typeof raw.author !== "string") errors.push('"author" must be a string.');
  if (raw.license !== undefined && typeof raw.license !== "string") errors.push('"license" must be a string.');

  const permissions = raw.permissions ?? [];
  if (!Array.isArray(permissions)) errors.push('"permissions" must be a list.');
  else {
    for (const permission of permissions) {
      if (!PERMISSIONS.has(permission)) errors.push(`Unknown permission "${permission}". Known: ${[...PERMISSIONS].join(", ")}.`);
    }
    if (new Set(permissions).size !== permissions.length) errors.push('"permissions" has duplicates.');
  }

  const main = inside(dir, raw.main);
  if (typeof raw.main !== "string" || !main) errors.push('"main" must be a file inside the plugin folder, like "index.mjs".');
  else if (!existsSync(main) || !statSync(main).isFile()) errors.push(`"main" points at ${raw.main}, which does not exist.`);

  const contributes = raw.contributes ?? {};
  if (!isObject(contributes)) errors.push('"contributes" must be an object.');
  else {
    const commands = contributes.commands ?? [];
    if (!Array.isArray(commands)) errors.push('"contributes.commands" must be a list.');
    else {
      const seen = new Set();
      commands.forEach((command, index) => {
        const where = `contributes.commands[${index}]`;
        if (!isObject(command)) return errors.push(`${where} must be an object.`);
        if (!COMMAND_ID.test(String(command.id ?? ""))) errors.push(`${where}.id must be lowercase letters, numbers, dots, dashes or underscores.`);
        if (seen.has(command.id)) errors.push(`${where}.id "${command.id}" is used twice.`);
        seen.add(command.id);
        if (typeof command.title !== "string" || !command.title.trim()) errors.push(`${where}.title must be a short name.`);
        if (command.mutates !== undefined && typeof command.mutates !== "boolean") errors.push(`${where}.mutates must be true or false.`);
        if (command.params !== undefined) {
          if (!isObject(command.params)) errors.push(`${where}.params must be an object.`);
          else {
            for (const [name, spec] of Object.entries(command.params)) {
              const at = `${where}.params.${name}`;
              if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) errors.push(`${at} is not a valid argument name.`);
              if (!isObject(spec)) {
                errors.push(`${at} must be an object like {"type":"number"}.`);
                continue;
              }
              if (!PARAM_TYPES.has(spec.type)) errors.push(`${at}.type must be one of: ${[...PARAM_TYPES].join(", ")}.`);
              if (spec.required !== undefined && typeof spec.required !== "boolean") errors.push(`${at}.required must be true or false.`);
              if (spec.description !== undefined && typeof spec.description !== "string") errors.push(`${at}.description must be a string.`);
              if (spec.values !== undefined && (!Array.isArray(spec.values) || !spec.values.length)) errors.push(`${at}.values must be a non-empty list.`);
            }
          }
        }
      });
    }

    const panels = contributes.panels ?? [];
    if (!Array.isArray(panels)) errors.push('"contributes.panels" must be a list.');
    else {
      const seen = new Set();
      panels.forEach((panel, index) => {
        const where = `contributes.panels[${index}]`;
        if (!isObject(panel)) return errors.push(`${where} must be an object.`);
        if (!COMMAND_ID.test(String(panel.id ?? ""))) errors.push(`${where}.id is not valid.`);
        if (seen.has(panel.id)) errors.push(`${where}.id "${panel.id}" is used twice.`);
        seen.add(panel.id);
        if (typeof panel.title !== "string" || !panel.title.trim()) errors.push(`${where}.title must be a short name.`);
        const entry = inside(dir, panel.entry);
        if (!entry) errors.push(`${where}.entry must be a file inside the plugin folder, like "panel/index.html".`);
        else if (!existsSync(entry) || !statSync(entry).isFile()) errors.push(`${where}.entry points at ${panel.entry}, which does not exist.`);
        for (const size of ["width", "height"]) {
          if (panel[size] !== undefined && (typeof panel[size] !== "number" || panel[size] < 200 || panel[size] > 3000)) errors.push(`${where}.${size} must be between 200 and 3000.`);
        }
      });
    }

    const presets = contributes.presets ?? [];
    if (!Array.isArray(presets)) errors.push('"contributes.presets" must be a list.');
    else {
      const seen = new Set();
      presets.forEach((preset, index) => {
        const where = `contributes.presets[${index}]`;
        if (!isObject(preset)) return errors.push(`${where} must be an object.`);
        if (!COMMAND_ID.test(String(preset.id ?? ""))) errors.push(`${where}.id is not valid.`);
        if (seen.has(preset.id)) errors.push(`${where}.id "${preset.id}" is used twice.`);
        seen.add(preset.id);
        if (typeof preset.title !== "string" || !preset.title.trim()) errors.push(`${where}.title must be a short name.`);
        const file = inside(dir, preset.file);
        if (!file) errors.push(`${where}.file must be a file inside the plugin folder.`);
        else if (!existsSync(file) || !statSync(file).isFile()) errors.push(`${where}.file points at ${preset.file}, which does not exist.`);
      });
    }
  }

  if (errors.length) throw new ManifestError(file, errors);

  return {
    ...raw,
    description: raw.description ?? "",
    author: raw.author ?? "",
    license: raw.license ?? "",
    permissions: [...new Set(permissions)],
    contributes: {
      commands: (contributes.commands ?? []).map((command) => ({
        description: "",
        mutates: false,
        params: {},
        ...command,
      })),
      panels: contributes.panels ?? [],
      presets: contributes.presets ?? [],
    },
    dir: path.resolve(dir),
  };
};

export const readManifest = (dir) => {
  const file = path.join(dir, "manifest.json");
  if (!existsSync(file)) throw new ManifestError(file, ["manifest.json is missing."]);
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new ManifestError(file, [`manifest.json is not valid JSON: ${error.message}`]);
  }
  return validateManifest(raw, dir, file);
};
