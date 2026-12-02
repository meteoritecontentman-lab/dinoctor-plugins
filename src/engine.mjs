// The local bridge to a running Dinoctor window.
//
// Dinoctor serves a small HTTP API on 127.0.0.1 and keeps its port in its data folder. This is the same
// contract the official dinoctor-mcp uses, so plugins see exactly the tools the AI sees. Only localhost is
// contacted; nothing leaves this computer unless a plugin is granted network permission.

import http from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { appDataFolder } from "./config.mjs";

export const enginePort = () => {
  if (process.env.DINOCTOR_PORT) return Number(process.env.DINOCTOR_PORT);
  try {
    const kept = Number(readFileSync(path.join(appDataFolder(), "port"), "utf8"));
    if (kept) return kept;
  } catch {
    // The app has not run yet.
  }
  return 3007;
};

const base = () => `http://127.0.0.1:${enginePort()}`;

const NOT_OPEN =
  "Dinoctor isn't open. Open the Dinoctor app first, then try again. (The plugin host only talks to the running app.)";

export const engineUp = async () => {
  try {
    const r = await fetch(`${base()}/api/agent/hello`, { signal: AbortSignal.timeout(2000) });
    if (!r.ok) return { engine: false, page: false };
    const json = await r.json();
    return { engine: true, page: !!json.page, port: enginePort() };
  } catch {
    return { engine: false, page: false, port: enginePort() };
  }
};

// node:http rather than fetch: a render or a look can take longer than fetch's five minute limit.
const once = (method, route, body, timeoutMs) =>
  new Promise((resolve, reject) => {
    const port = enginePort();
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path: route,
        method,
        headers: {
          Host: `localhost:${port}`,
          Origin: `http://localhost:${port}`,
          ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString() }));
        res.on("error", reject);
      },
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });

export const api = async (method, route, body, timeoutMs = 120000) => {
  let response;
  try {
    response = await once(method, route, body, timeoutMs);
  } catch (error) {
    if (error.message === "timeout") {
      throw new Error("Dinoctor took too long to answer. Check its window isn't busy, then try again.");
    }
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      response = await once(method, route, body, timeoutMs);
    } catch {
      throw new Error(NOT_OPEN);
    }
  }

  let json;
  try {
    json = response.text ? JSON.parse(response.text) : {};
  } catch {
    json = { text: response.text };
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(json.error || `Dinoctor answered ${response.status}.`);
  }
  return json;
};

// Call one of Dinoctor's own tools inside the open window.
export const call = async (tool, args = {}, { timeoutMs = 120000 } = {}) => {
  const answer = await api("POST", "/api/agent/call", { tool, args: args ?? {} }, timeoutMs);
  if (answer && answer.ok === false) throw new Error(answer.error || `Dinoctor refused ${tool}.`);
  return answer.value;
};
