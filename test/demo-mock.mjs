#!/usr/bin/env node
// Demo that doesn't require Dinoctor to be open: validates manifests and shows the host flow.

import { PluginHost } from "../src/host.mjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "examples");
const host = new PluginHost({ root });
const report = await host.discover();
console.log(JSON.stringify(report, null, 2));
