// Where Dinoctor and its plugins live on this computer.

import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const appDataFolder = () =>
  process.env.DINOCTOR_HOME ||
  (process.platform === "win32"
    ? path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Dinoctor")
    : process.platform === "darwin"
      ? path.join(os.homedir(), "Library", "Application Support", "Dinoctor")
      : path.join(os.homedir(), ".config", "Dinoctor"));

// Deliberately outside the app's data folder: plugins are the person's files, not the app's cache.
export const pluginsRoot = () =>
  process.env.DINOCTOR_PLUGINS || path.join(os.homedir(), "Dinoctor", "Plugins");

export const pluginDataRoot = () =>
  process.env.DINOCTOR_PLUGIN_DATA || path.join(os.homedir(), "Dinoctor", "Plugin Data");

export const pluginDataDir = (id) => path.join(pluginDataRoot(), id);

export const hostRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
