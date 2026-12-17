import { describe, expect, it } from "vitest";
import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { buildCommonHeroComparisons, buildCompareMetricRows } from "./player-compare-logic";

function createOverview(overrides: Partial<PlayerOverviewResponse> = {}): PlayerOverviewResponse {
  return {
    playerId: "p1",
    playerName: "김알파",
    playerNickname: "alpha",
    withdrawnAt: null,
    standing: { score: 65, rank: 1, totalRankedPlayers: 10, nextTierLabel: null, pointsToNextTier: null },
    primaryRole: "MAIN_DEALER",
    styleTags: [],
    matchStats: { totalGames: 10, wins: 6, losses: 4, draws: 0, winRate: 60 },
    gameStats: { totalGames: 20, wins: 12, losses: 8, draws: 0, winRate: 60 },
    matchStreak: { result: "WIN", count: 2 },
    situationStats: {
      lunch: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      dinner: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      leader: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      member: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      switchedTeam: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
      originalTeam: { totalGames: 0, wins: 0, losses: 0, draws: 0, winRate: 0 },
    },
    roleStats: [],
    performance: {
      totalGames: 20,
      timedGames: 20,
      averageKills: 6,
      averageDeaths: 3,
      averageTakedowns: 16,
      kda: 5.33,
      killParticipation: 70,
      averageOpRank: 3.1,
      mvpCount: 5,
      aceCount: 2,
      mvpRate: 25,
      aceRate: 10,
      deadTimeRatio: 8.5,
      averageHeroDamage: 65000,
      averageSiegeDamage: 90000,
      averageHealingDone: 0,
      averageDamageTaken: 25000,
      averageExperienceContribution: 12000,
      averageTimeCCd: 10,
      averageMercCamps: 2,
      averageRegenGlobes: 20,
      heroDamagePerMin: 3200,
      siegeDamagePerMin: 4500,
      healingDonePerMin: 0,
      damageTakenPerMin: 1200,
      experiencePerMin: 600,
      ccPerMin: 0.5,
    },
    clubComparison: {
      clubAverage: {} as PlayerOverviewResponse["performance"],
      percentiles: {
        averageOpRank: null,
        killParticipation: null,
        deadTimeRatio: null,
        heroDamagePerMin: null,
        siegeDamagePerMin: null,
        healingDonePerMin: null,
        damageTakenPerMin: null,
        experiencePerMin: null,
        ccPerMin: null,
      },
    },
    performanceByRole: {},
    clubComparisonByRole: {},
    heroStats: [],
    heroStatsByMap: [],
    mapStats: [],
    recentGames: [],
    insights: {
      bestTeammates: [],
      toughOpponents: [],
      targetBans: [],
      draftOrder: null,
    },
    ...overrides,
  };
}

describe("player-compare-logic", () => {
  it("determines winner correctly for both higher-is-better and lower-is-better metrics", () => {
    const a = createOverview();
    const b = createOverview({
      playerId: "p2",
      playerNickname: "beta",
      matchStats: { totalGames: 10, wins: 7, losses: 3, draws: 0, winRate: 70 },
      performance: {
        ...a.performance,
        averageOpRank: 4.5,
        deadTimeRatio: 12.2,
      },
    });

    const rows = buildCompareMetricRows(a, b);
    expect(rows.find((r) => r.key === "matchWinRate")?.winner).toBe("B");
    expect(rows.find((r) => r.key === "opRank")?.winner).toBe("A");
    expect(rows.find((r) => r.key === "deadTimeRatio")?.winner).toBe("A");
  });

  it("extracts shared heroes with at least 2 games each", () => {
    const baseHero = {
      hero: "Valla" as const,
      totalGames: 5,
      wins: 3,
      losses: 2,
      draws: 0,
      winRate: 60,
      conservativeWinRate: 52,
      primaryRole: "MAIN_DEALER" as const,
      averageKills: 5,
      averageDeaths: 2,
      averageTakedowns: 12,
      kda: 6,
      averageOpRank: 3,
      averageHeroDamage: 60000,
      averageHealingDone: 0,
      averageDamageTaken: 20000,
      averageExperienceContribution: 10000,
      mvpCount: 1,
      aceCount: 0,
    };

    const a = createOverview({ heroStats: [baseHero] });
    const b = createOverview({
      playerId: "p2",
      heroStats: [{ ...baseHero, totalGames: 4, wins: 1, losses: 3, winRate: 25 }],
    });

    const common = buildCommonHeroComparisons(a, b);
    expect(common).toHaveLength(1);
    expect(common[0]).toMatchObject({ hero: "Valla", winRateA: 60, winRateB: 25 });
  });
});
