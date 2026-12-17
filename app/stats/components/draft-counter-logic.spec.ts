import { describe, expect, it } from "vitest";
import type { DraftHelperResponse } from "@/app/api/stats/types";
import { recommendDraftPicks } from "./draft-counter-logic";

const SAMPLE_DATA: DraftHelperResponse = {
  heroes: [
    {
      hero: "Tychus",
      totalGames: 20,
      wins: 12,
      losses: 8,
      draws: 0,
      baseWinRate: 60,
      banCount: 4,
      masters: [{ playerId: "p1", playerNickname: "alpha", games: 10, wins: 7, losses: 3, winRate: 70 }],
      counters: [],
      strongAgainst: [],
    },
    {
      hero: "Valla",
      totalGames: 20,
      wins: 10,
      losses: 10,
      draws: 0,
      baseWinRate: 50,
      banCount: 2,
      masters: [],
      counters: [],
      strongAgainst: [],
    },
    {
      hero: "Diablo",
      totalGames: 15,
      wins: 8,
      losses: 7,
      draws: 0,
      baseWinRate: 53.3,
      banCount: 5,
      masters: [],
      counters: [],
      strongAgainst: [],
    },
  ],
  matchups: [
    {
      hero: "Tychus",
      opponentHero: "Diablo",
      games: 8,
      wins: 7,
      losses: 1,
      winRate: 87.5,
      deltaPercentPoint: 27.5,
    },
    {
      hero: "Valla",
      opponentHero: "Diablo",
      games: 8,
      wins: 3,
      losses: 5,
      winRate: 37.5,
      deltaPercentPoint: -12.5,
    },
  ],
  synergies: [
    {
      heroA: "Ana",
      heroB: "Tychus",
      games: 6,
      wins: 5,
      losses: 1,
      winRate: 83.3,
      synergyLift: 18.0,
    },
  ],
  mapStats: [
    {
      map: "CursedHollow",
      hero: "Tychus",
      games: 6,
      wins: 4,
      losses: 2,
      winRate: 66.7,
    },
  ],
};

describe("recommendDraftPicks", () => {
  it("returns empty array when no map, enemy, or ally criteria are selected", () => {
    expect(
      recommendDraftPicks({
        data: SAMPLE_DATA,
        selectedMap: null,
        enemyHeroes: [],
        allyHeroes: [],
        roleFilter: "ALL",
      }),
    ).toEqual([]);
  });

  it("ranks heroes combining enemy counter, ally synergy, and map win rate while excluding already picked heroes", () => {
    const recs = recommendDraftPicks({
      data: SAMPLE_DATA,
      selectedMap: "CursedHollow",
      enemyHeroes: ["Diablo"],
      allyHeroes: ["Ana"],
      roleFilter: "ALL",
    });

    expect(recs.some((r) => r.heroSummary.hero === "Diablo")).toBe(false);
    expect(recs[0].heroSummary.hero).toBe("Tychus");
    expect(recs[0].score).toBeGreaterThan(recs[1].score);
    expect(recs[0].reasons.map((r) => r.kind)).toEqual(["counter", "synergy", "map"]);
  });
});
