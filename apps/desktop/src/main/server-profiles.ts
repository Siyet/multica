import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { deriveProfileName } from "./daemon-profile";
import type { AddDesktopServerResult } from "../shared/desktop-server-ipc";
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

type ProfileErrorReason = Exclude<AddDesktopServerResult, { ok: true }>["reason"];

export class ServerProfileError extends Error {
  constructor(readonly reason: ProfileErrorReason, message: string) {
    super(message);
  }
}

export function parseAdditionalServers(raw: string, primary: RuntimeConfig | null): ServerProfile[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("Expected a list of server profiles");
  const daemonProfiles = new Set(primary ? [deriveProfileName(primary.apiUrl)] : []);
  const webOrigins = new Set(primary ? [new URL(primary.appUrl).origin] : []);
  return parsed.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || !("name" in entry) ||
      typeof entry.name !== "string" || !entry.name.trim() || entry.name.length > 80) {
      throw new ServerProfileError("invalid_name", "Each server must have a name of at most 80 characters");
    }
    let config: RuntimeConfig;
    try {
      config = parseRuntimeConfig(JSON.stringify({ ...entry, schemaVersion: 1 }));
      for (const address of [config.apiUrl, config.appUrl, config.wsUrl]) {
        const url = new URL(address);
        if (url.username || url.password) throw new Error("Embedded credentials are not supported");
      }
    } catch {
      throw new ServerProfileError("invalid_url", "The server has an invalid URL");
    }
    const daemon = deriveProfileName(config.apiUrl);
    const webOrigin = new URL(config.appUrl).origin;
    if (daemonProfiles.has(daemon) || webOrigins.has(webOrigin)) {
      throw new ServerProfileError("duplicate", "Each server must have a distinct API host and web origin");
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
): Promise<ServerProfile[] | null> {
  try {
    return parseAdditionalServers(await readFile(path, "utf8"), primary.ok ? primary.config : null);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function serializeAdditionalServers(profiles: readonly ServerProfile[]): unknown[] {
  return profiles.flatMap(({ name, config }) => (
    config.ok ? [{ name, ...config.config }] : []
  ));
}

export async function saveAdditionalServers(path: string, profiles: readonly ServerProfile[]): Promise<void> {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = join(directory, `.desktop-servers-${randomUUID()}.tmp`);
  try {
    const content = JSON.stringify(serializeAdditionalServers(profiles), null, 2) + "\n";
    await writeFile(temporary, content, { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}
