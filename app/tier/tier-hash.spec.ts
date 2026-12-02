import { describe, expect, it } from "vitest";
import { formatTierHash, parseTierHash } from "./tier-hash";

describe("parseTierHash", () => {
  it("defaults to the tier tab for empty or unknown hashes", () => {
    expect(parseTierHash("")).toEqual({ tab: "tier", hero: "" });
    expect(parseTierHash("#tier")).toEqual({ tab: "tier", hero: "" });
    expect(parseTierHash("#unknown")).toEqual({ tab: "tier", hero: "" });
  });

  it("parses the hero detail tab with and without a valid hero", () => {
    expect(parseTierHash("#hero")).toEqual({ tab: "hero", hero: "" });
    expect(parseTierHash("#hero:Abathur")).toEqual({ tab: "hero", hero: "Abathur" });
  });

  it("ignores unknown or malformed hero names while keeping the hero tab", () => {
    expect(parseTierHash("#hero:NotARealHero")).toEqual({ tab: "hero", hero: "" });
    expect(parseTierHash("#hero:%E0%A4%A")).toEqual({ tab: "hero", hero: "" });
  });
});

describe("formatTierHash", () => {
  it("formats tier and hero detail hashes", () => {
    expect(formatTierHash("tier", "")).toBe("#tier");
    expect(formatTierHash("tier", "Abathur")).toBe("#tier");
    expect(formatTierHash("hero", "")).toBe("#hero");
    expect(formatTierHash("hero", "Abathur")).toBe("#hero:Abathur");
  });
});
