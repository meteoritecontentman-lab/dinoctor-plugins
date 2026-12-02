// What a plugin is allowed to do. Permissions are declared in manifest.json, shown at install time and
// enforced on every bridge call. They are guardrails for honest plugins; the process sandbox is the wall.

export const PERMISSIONS = new Set([
  "project:read", // read the project and the style library
  "project:write", // change the project (undoable)
  "render", // start or cancel a render
  "media", // bring in or replace media (upload, music, own voice, pictures)
  "spend", // anything that can cost the person money or credits
  "network", // make outbound HTTP requests
  "engine:all", // escape hatch: call any tool, including ones added in future Dinoctor versions
]);

export const PERMISSION_NOTES = {
  "project:read": "Read the project, shots, styles and libraries.",
  "project:write": "Change the project. Every change is undoable in Dinoctor.",
  render: "Start and cancel renders, which use the computer for a while.",
  media: "Bring in files and pictures, and replace project media.",
  spend: "Use services that can cost money or credits (AI pictures, voices, style jobs).",
  network: "Make requests to the internet. Everything else stays on this computer.",
  "engine:all": "Call every Dinoctor tool, including tools added in future versions.",
};

const READ_TOOLS = new Set([
  "status",
  "get_project",
  "get_shot",
  "list_styles",
  "library",
  "how_to",
  "directing_guide",
  "list_projects",
  "my_styles",
  "generated_pictures",
  "generator_account",
  "voices",
  "look_at_shot",
  "open_dinoctor",
]);

const WRITE_TOOLS = new Set([
  "new_project",
  "set_style",
  "set_format",
  "add_scene",
  "add_shot",
  "remove",
  "move",
  "duplicate",
  "cut_shot",
  "rename_scene",
  "edit_project",
  "set_cast",
  "direct_cast",
  "set_text",
  "set_camera",
  "set_light",
  "set_place",
  "set_keyframes",
  "set_transition",
  "shot_move",
  "add_preset",
  "set_element",
  "set_look",
  "set_world",
  "sound_fx",
  "sound_effects",
  "save_project",
  "open_project",
  "use_style",
  "fill_spot",
  "put_picture",
  "upload",
  "music",
  "own_voice",
  "draw",
  "rate_style",
  "delete_style",
]);

const SPEND_TOOLS = new Set(["speak", "remove_background", "relight", "cutout"]);

// Tools whose cost depends on an action argument. Read-only actions stay free.
const action = (args) => String(args?.action ?? "").toLowerCase();

export const classifyTool = (name, args = {}) => {
  if (name === "open_dinoctor") return { read: true, permissions: [] };
  if (READ_TOOLS.has(name)) return { read: true, permissions: ["project:read"] };

  if (name === "generate_picture") {
    const a = action(args);
    return a === "status" || a === "list"
      ? { read: true, permissions: ["project:read"] }
      : { read: false, permissions: ["spend", "media"] };
  }
  if (name === "style_job") {
    const a = action(args);
    if (a === "status") return { read: true, permissions: ["project:read"] };
    if (a === "build" || a === "fix" || a === "continue") return { read: false, permissions: ["spend", "project:write"] };
    return { read: false, permissions: ["project:write"] };
  }
  if (name === "render") {
    return action(args) === "status"
      ? { read: true, permissions: ["project:read"] }
      : { read: false, permissions: ["render"] };
  }
  if (name === "script") {
    const a = action(args);
    if (a === "get" || a === "" ) return { read: true, permissions: ["project:read"] };
    if (args?.topic) return { read: false, permissions: ["spend", "project:write"] };
    return { read: false, permissions: ["project:write"] };
  }
  if (name === "samples") {
    return action(args) === "add"
      ? { read: false, permissions: ["project:write"] }
      : { read: true, permissions: ["project:read"] };
  }
  if (name === "templates") {
    return action(args) === "delete" || action(args) === "add"
      ? { read: false, permissions: ["project:write"] }
      : { read: true, permissions: ["project:read"] };
  }
  if (name === "draw") {
    return action(args) === "describe" ? { read: true, permissions: ["project:read"] } : { read: false, permissions: ["project:write"] };
  }
  if (SPEND_TOOLS.has(name)) return { read: false, permissions: ["spend", "media", "project:write"] };
  if (WRITE_TOOLS.has(name)) return { read: false, permissions: ["project:write"] };

  return { read: false, permissions: ["engine:all"], unknown: true };
};

export class PermissionError extends Error {
  constructor(pluginId, needed, tool) {
    super(
      `Plugin "${pluginId}" needs the ${needed.map((p) => `"${p}"`).join(" + ")} permission to call ${tool}. Add it to the plugin's manifest permissions if the person agrees.`,
    );
    this.name = "PermissionError";
    this.code = "E_PERMISSION";
    this.needed = needed;
    this.tool = tool;
  }
}

export const hasPermission = (manifest, permission) =>
  manifest.permissions.includes(permission) || manifest.permissions.includes("engine:all");

export const assertToolAllowed = (manifest, name, args = {}) => {
  const { permissions, unknown } = classifyTool(name, args);
  if (unknown) {
    if (manifest.permissions.includes("engine:all")) return;
    throw new PermissionError(manifest.id, ["engine:all"], name);
  }
  const missing = permissions.filter((permission) => !hasPermission(manifest, permission));
  if (missing.length) throw new PermissionError(manifest.id, missing, name);
};

export const assertPermission = (manifest, permission, what) => {
  if (!hasPermission(manifest, permission)) throw new PermissionError(manifest.id, [permission], what);
};
