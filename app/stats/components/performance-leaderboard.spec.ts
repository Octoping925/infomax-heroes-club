import { describe, expect, it } from "vitest";
import type { PlayerPerformanceRankingItem } from "@/app/api/stats/types";
import { buildRankedEntries, getMetricSpec } from "./performance-leaderboard";

function createItem(
  id: string,
  overrides: Partial<PlayerPerformanceRankingItem> = {},
): PlayerPerformanceRankingItem {
  return {
    playerId: id,
    playerName: id,
    playerNickname: id,
    winRate: 50,
    primaryRole: "MAIN_DEALER",
    signatureHero: "Valla",
    totalGames: 10,
    timedGames: 10,
    averageKills: 5,
    averageDeaths: 3,
    averageTakedowns: 15,
    kda: 5,
    killParticipation: 65,
    averageOpRank: 4.5,
    mvpCount: 2,
    aceCount: 1,
    mvpRate: 20,
    aceRate: 10,
    deadTimeRatio: 10,
    averageHeroDamage: 50000,
    averageSiegeDamage: 80000,
    averageHealingDone: 0,
    averageDamageTaken: 30000,
    averageExperienceContribution: 12000,
    averageTimeCCd: 15,
    averageMercCamps: 2,
    averageRegenGlobes: 20,
    heroDamagePerMin: 2500,
    siegeDamagePerMin: 4000,
    healingDonePerMin: 0,
    damageTakenPerMin: 1500,
    experiencePerMin: 600,
    ccPerMin: 0.75,
    ...overrides,
  };
}

describe("performance-leaderboard", () => {
  it("filters by minGames and sorts ascending for lower-is-better metrics like opRank", () => {
    const players = [
      createItem("p1", { totalGames: 2, averageOpRank: 1.5 }),
      createItem("p2", { totalGames: 12, averageOpRank: 3.2 }),
      createItem("p3", { totalGames: 10, averageOpRank: 2.1 }),
    ];

    const { entries } = buildRankedEntries({
      players,
      metric: getMetricSpec("opRank"),
      minGames: 5,
      perMinute: false,
    });

    expect(entries.map((e) => e.player.playerId)).toEqual(["p3", "p2"]);
    expect(entries[0].barPercent).toBe(100);
    expect(entries[1].barPercent).toBeLessThan(100);
  });

  it("uses per-minute values when perMinute is enabled on supported metrics", () => {
    const players = [
      createItem("p1", { averageHeroDamage: 60000, heroDamagePerMin: 2200 }),
      createItem("p2", { averageHeroDamage: 55000, heroDamagePerMin: 3100 }),
    ];

    const perGame = buildRankedEntries({
      players,
      metric: getMetricSpec("heroDamage"),
      minGames: 5,
      perMinute: false,
    });
    expect(perGame.entries[0].player.playerId).toBe("p1");

    const perMin = buildRankedEntries({
      players,
      metric: getMetricSpec("heroDamage"),
      minGames: 5,
      perMinute: true,
    });
    expect(perMin.entries[0].player.playerId).toBe("p2");
    expect(perMin.entries[0].value).toBe(3100);
  });
});
