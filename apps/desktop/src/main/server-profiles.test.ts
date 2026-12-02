// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseRuntimeConfig } from "../shared/runtime-config";
import { parseAdditionalServers } from "./server-profiles";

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
});
