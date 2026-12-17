import { describe, expect, it } from "vitest";
import { calculateMatchupWinProbability } from "./win-probability";

describe("calculateMatchupWinProbability", () => {
  it("returns 50:50 when both teams have identical metrics", () => {
    const team = {
      averageRecentWinRate: 55,
      averageOverallWinRate: 52,
      averageMatchTypeWinRate: 50,
      averageSynergyWinRate: 50,
    };

    const result = calculateMatchupWinProbability({
      teamA: team,
      teamB: team,
      headToHeadEdge: 0,
      matchType: "LUNCH",
    });

    expect(result.teamA).toBe(50);
    expect(result.teamB).toBe(50);
    expect(result.factors).toHaveLength(5);
    expect(result.factors.find((f) => f.label === "점심 내전")?.teamAEdge).toBe(0);
  });

  it("omits synergy factor when either team has null synergy win rate", () => {
    const result = calculateMatchupWinProbability({
      teamA: {
        averageRecentWinRate: 60,
        averageOverallWinRate: 55,
        averageMatchTypeWinRate: 55,
        averageSynergyWinRate: null,
      },
      teamB: {
        averageRecentWinRate: 50,
        averageOverallWinRate: 50,
        averageMatchTypeWinRate: 50,
        averageSynergyWinRate: 50,
      },
      headToHeadEdge: 0,
      matchType: "DINNER",
    });

    expect(result.teamA).toBeGreaterThan(50);
    expect(result.teamA + result.teamB).toBeCloseTo(100, 1);
    expect(result.factors.some((f) => f.label === "팀 시너지")).toBe(false);
    expect(result.factors.some((f) => f.label === "저녁 내전")).toBe(true);
  });

  it("clamps probability within [20, 80]", () => {
    const result = calculateMatchupWinProbability({
      teamA: {
        averageRecentWinRate: 100,
        averageOverallWinRate: 100,
        averageMatchTypeWinRate: 100,
        averageSynergyWinRate: 100,
      },
      teamB: {
        averageRecentWinRate: 0,
        averageOverallWinRate: 0,
        averageMatchTypeWinRate: 0,
        averageSynergyWinRate: 0,
      },
      headToHeadEdge: 100,
      matchType: "LUNCH",
    });

    expect(result.teamA).toBe(80);
    expect(result.teamB).toBe(20);
  });
});
