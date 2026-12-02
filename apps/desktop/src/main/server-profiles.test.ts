// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseRuntimeConfig } from "../shared/runtime-config";
import { loadAdditionalServers, parseAdditionalServers, saveAdditionalServers } from "./server-profiles";

const primary = parseRuntimeConfig(JSON.stringify({
  schemaVersion: 1,
  apiUrl: "https://api.example.test",
}));

describe("additional desktop servers", () => {
  it("derives a stable storage identity from the API URL rather than the display name", () => {
    const parse = (name: string, apiUrl: string) =>
      parseAdditionalServers(JSON.stringify([{ name, apiUrl }]), primary)[0];
    const team = parse("Team", "https://team.example.test");
    expect(team.config).toMatchObject({
      ok: true,
      config: { wsUrl: "wss://team.example.test/ws" },
    });
    expect(parse("Renamed", "https://team.example.test/").id).toBe(team.id);
    expect(parse("Team", "https://other.example.test").id).not.toBe(team.id);
  });

  it("rejects profiles that would share the primary server's local daemon or deep links", () => {
    expect(() => parseAdditionalServers(JSON.stringify([
      { name: "Different path", apiUrl: "https://api.example.test/other" },
    ]), primary)).toThrow("distinct API host");
    expect(() => parseAdditionalServers(JSON.stringify([
      { name: "Other API", apiUrl: "https://other.example.test", appUrl: "https://example.test" },
    ]), primary)).toThrow("distinct API host");
  });

  it("rejects two additional servers that would share one daemon profile", () => {
    expect(() => parseAdditionalServers(JSON.stringify([
      { name: "First", apiUrl: "https://team.example.test" },
      { name: "Second", apiUrl: "http://team.example.test" },
    ]), primary)).toThrow("distinct API host");
  });

  it("rejects credentials embedded in any server address", () => {
    expect(() => parseAdditionalServers(JSON.stringify([
      { name: "Team", apiUrl: "https://team.example.test", appUrl: "https://token@other.example.test" },
    ]), primary)).toThrow("invalid URL");
  });

  it("restores added profiles with the same isolation identity after restart", async () => {
    const directory = await mkdtemp(join(tmpdir(), "multica-servers-"));
    const path = join(directory, "desktop-servers.json");
    try {
      const profiles = parseAdditionalServers(JSON.stringify([
        { name: "Team", apiUrl: "https://team.example.test" },
        { name: "Local", apiUrl: "http://127.0.0.1:8080", appUrl: "http://127.0.0.1:3000" },
      ]), primary);
      expect(await loadAdditionalServers(path, { ok: true, config: primary })).toBeNull();
      await saveAdditionalServers(path, profiles);
      expect(JSON.parse(await readFile(path, "utf8"))).toHaveLength(2);
      expect(await loadAdditionalServers(path, { ok: true, config: primary })).toEqual(profiles);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
