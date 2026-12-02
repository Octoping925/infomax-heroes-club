import { describe, expect, it } from "vitest";
import type { Hero } from "@/domain/hots/models";
import type { HeroMetaStat } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import { rankHeroMaps } from "./rank-hero-maps";

const HEALERS: Hero[] = ["Ana", "Anduin", "Alexstrasza", "Brightwing", "Kharazim"];

function healers(anaWinRate: number): HeroMetaStat[] {
  return HEALERS.map((hero, index) => {
    const winRate = hero === "Ana" ? anaWinRate : 46 + index;
    const wins = Math.round(winRate * 10);
    return { hero, games: 1000, wins, losses: 1000 - wins, winRate, pickRate: 10, banRate: null };
  });
}

describe("rankHeroMaps", () => {
  it("orders maps by the hero's tier within each map and skips maps without the hero", () => {
    const rows = rankHeroMaps(
      {
        SkyTemple: healers(40),
        Hanamura: healers(60),
        CursedHollow: healers(50).filter((row) => row.hero !== "Ana"),
      },
      "Ana",
    );

    expect(rows.map((row) => row.map)).toEqual(["Hanamura", "SkyTemple"]);
    expect(rows[0].tier).toBe("OP");
    expect(rows[1].tier).toBe("5티어");
  });

  it("puts ungraded maps (small sample) last", () => {
    const small = healers(70).map((row) => (row.hero === "Ana" ? { ...row, games: 50, wins: 35, losses: 15 } : row));
    const rows = rankHeroMaps({ SkyTemple: small, Hanamura: healers(40) }, "Ana");

    expect(rows.map((row) => [row.map, row.tier])).toEqual([
      ["Hanamura", "5티어"],
      ["SkyTemple", null],
    ]);
  });
});
