import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { deriveProfileName } from "./daemon-profile";
import {
  parseRuntimeConfig,
  type RuntimeConfig,
  type RuntimeConfigResult,
} from "../shared/runtime-config";

export interface ServerProfile {
  id: string;
  name: string;
  config: RuntimeConfigResult;
}

export function parseAdditionalServers(raw: string, primary: RuntimeConfig | null): ServerProfile[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Expected a list of server profiles");
  const daemonProfiles = new Set(primary ? [deriveProfileName(primary.apiUrl)] : []);
  const webOrigins = new Set(primary ? [new URL(primary.appUrl).origin] : []);
  return parsed.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || !("name" in entry) ||
      typeof entry.name !== "string" || !entry.name.trim()) {
      throw new Error("Each server must have a name");
    }
    const config = parseRuntimeConfig(JSON.stringify({ ...entry, schemaVersion: 1 }));
    const daemon = deriveProfileName(config.apiUrl);
    const webOrigin = new URL(config.appUrl).origin;
    if (daemonProfiles.has(daemon) || webOrigins.has(webOrigin)) {
      throw new Error("Each server must have a distinct API host and web origin");
    }
    daemonProfiles.add(daemon);
    webOrigins.add(webOrigin);
    const id = createHash("sha256").update(config.apiUrl).digest("hex").slice(0, 24);
    return { id, name: entry.name.trim(), config: { ok: true, config } };
  });
}

export async function loadAdditionalServers(
  path: string,
  primary: RuntimeConfigResult,
): Promise<ServerProfile[]> {
  try {
    return parseAdditionalServers(await readFile(path, "utf8"), primary.ok ? primary.config : null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
